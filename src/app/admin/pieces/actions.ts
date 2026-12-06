"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { logAdmin } from "@/lib/admin-log";
import { GENERIC_ERROR } from "@/lib/auth/errors";
import type { FormState } from "@/lib/auth/form-state";
import { getCurrentUser, isAdminRole, type CurrentUser } from "@/lib/auth/session";
import { AUDIENCES, findCategory, randomCode, slugify, type ProductStatus } from "@/lib/catalogue";
import { UUID_RE } from "@/lib/order-errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Identifiant en base d'une catégorie du site (par son adresse). */
async function categoryId(supabase: Supabase, slug: string) {
  const { data } = await supabase.from("categories").select("id").eq("slug", slug).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

// Articles et exemplaires : réservés à l'équipe (admin et super admin).
// Chaque action revérifie le rôle ; la base applique les mêmes règles (RLS).

const NOT_ALLOWED = "Action réservée à l'équipe de la boutique.";
const NOT_FOUND = "Article introuvable : il a peut-être été supprimé. Rechargez la page.";
const VARIANT_NOT_FOUND = "Exemplaire introuvable : il a peut-être été supprimé. Rechargez la page.";
const SUPER_ADMIN_ONLY = "Seul le super admin peut supprimer.";

async function staff(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  return user && isAdminRole(user.role) && !user.mustChangePassword ? user : null;
}

function text(formData: FormData, name: string) {
  const v = formData.get(name);
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
}

/** « 12 500 », « 12.500 » ou « 12500 F » → 12500 ; vide → null ; invalide → NaN. */
function amount(raw: string): number | null {
  const digits = raw.replace(/[\s.,]|f(cfa)?$/gi, "");
  if (!digits) return null;
  return /^\d{1,9}$/.test(digits) ? Number(digits) : Number.NaN;
}

function variantReference() {
  return `LP-${randomCode(6)}`;
}

// --- Articles ---------------------------------------------------------------------------------------

type ProductFields = {
  name: string;
  category: string;
  audience: string;
  price: number;
  compare_at_price: number | null;
  price_on_request: boolean;
  featured: boolean;
  brand: string | null;
  description: string;
};

function readProduct(formData: FormData): { fields?: ProductFields; fieldErrors: Record<string, string>; values: Record<string, string> } {
  const values: Record<string, string> = {
    name: text(formData, "name"),
    category: text(formData, "category"),
    audience: text(formData, "audience"),
    price: text(formData, "price"),
    compare_at_price: text(formData, "compare_at_price"),
    brand: text(formData, "brand"),
    description: String(formData.get("description") ?? "").trim(),
    price_on_request: formData.get("price_on_request") === "1" ? "1" : "",
    featured: formData.get("featured") === "1" ? "1" : "",
  };
  const onRequest = values.price_on_request === "1";
  const fieldErrors: Record<string, string> = {};
  if (values.name.length < 2) fieldErrors.name = "Donnez un nom à l'article.";
  else if (values.name.length > 120) fieldErrors.name = "Nom trop long (120 caractères au plus).";
  if (!findCategory(values.category)) fieldErrors.category = "Choisissez la catégorie de l'article.";
  if (!AUDIENCES.some((a) => a.value === values.audience)) fieldErrors.audience = "Choisissez fille, garçon ou mixte.";
  // Prix sur demande : pas de prix (0 en base) ni d'ancien prix.
  const price = onRequest ? 0 : amount(values.price);
  if (!onRequest && (price === null || Number.isNaN(price) || price <= 0)) fieldErrors.price = "Prix en FCFA, en chiffres. Exemple : 12500.";
  const compare = onRequest ? null : amount(values.compare_at_price);
  if (compare !== null && (Number.isNaN(compare) || (price && compare <= price)))
    fieldErrors.compare_at_price = "Ancien prix : plus élevé que le prix, ou laissez vide.";
  if (values.brand.length > 60) fieldErrors.brand = "Marque trop longue (60 caractères au plus).";
  if (values.description.length > 2000) fieldErrors.description = "Description trop longue (2 000 caractères au plus).";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };
  return {
    fieldErrors,
    values,
    fields: {
      name: values.name,
      category: values.category,
      audience: values.audience,
      price: price as number,
      compare_at_price: compare,
      price_on_request: onRequest,
      featured: values.featured === "1",
      brand: values.brand || null,
      description: values.description,
    },
  };
}

type VariantFields = { size: string | null; age_range: string | null; measurements: string | null; stock_qty: number };

function readVariant(size: string, age: string, measurements: string, qty: string): VariantFields | string {
  const n = qty === "" ? Number.NaN : Number(qty);
  if (!Number.isInteger(n) || n < 0 || n > 999) return "Quantité : un nombre entier, 0 ou plus.";
  if (!size && !age) return "Indiquez au moins la taille ou l'âge.";
  if (size.length > 40 || age.length > 40 || measurements.length > 120) return "Texte trop long.";
  return { size: size || null, age_range: age || null, measurements: measurements || null, stock_qty: n };
}

/** Crée l'article (en brouillon) et ses exemplaires, puis ouvre sa fiche pour ajouter les photos. */
export async function createProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  const { fields, fieldErrors, values } = readProduct(formData);

  const sizes = formData.getAll("variant_size").map(String);
  const ages = formData.getAll("variant_age").map(String);
  const measures = formData.getAll("variant_measurements").map(String);
  const qtys = formData.getAll("variant_qty").map(String);
  const variants: VariantFields[] = [];
  const rows = qtys.map((q, i) => [sizes[i] ?? "", ages[i] ?? "", measures[i] ?? "", q].map((x) => x.trim()));
  // Les lignes saisies reviennent avec une erreur, pour être réaffichées telles quelles.
  values.variants = JSON.stringify(rows);
  for (let i = 0; i < rows.length; i++) {
    const [size, age, m, q] = rows[i];
    if (!size && !age && !m && (q === "" || q === "1")) continue; // ligne laissée vide
    const v = readVariant(size, age, m, q);
    if (typeof v === "string") {
      fieldErrors.variants = `Exemplaire ${i + 1} : ${v}`;
      break;
    }
    variants.push(v);
  }
  if (!fieldErrors.variants && variants.length === 0) fieldErrors.variants = "Ajoutez au moins un exemplaire (taille ou âge, et quantité).";
  if (!fields || Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { category, ...data0 } = fields;
  const category_id = await categoryId(supabase, category);
  if (!category_id) return { error: GENERIC_ERROR, values };
  let productId = "";
  for (let attempt = 0; attempt < 3 && !productId; attempt++) {
    const slug = `${slugify(fields.name) || "article"}-${randomCode(4).toLowerCase()}`;
    const { data, error } = await supabase
      .from("products")
      .insert({ ...data0, category_id, slug, status: "brouillon" })
      .select("id")
      .single();
    if (data) productId = data.id;
    else if (error?.code !== "23505") {
      console.error("[articles] création :", error?.message);
      return { error: GENERIC_ERROR, values };
    }
  }
  if (!productId) return { error: GENERIC_ERROR, values };

  const { error: vError } = await supabase
    .from("product_variants")
    .insert(variants.map((v, i) => ({ ...v, product_id: productId, reference: variantReference(), position: i })));
  if (vError) {
    console.error("[articles] exemplaires :", vError.message);
    // Brouillon vide qui vient d'être créé : on l'efface (la base refuse toute suppression à l'équipe).
    await createAdminClient().from("products").delete().eq("id", productId);
    return { error: GENERIC_ERROR, values };
  }

  await logAdmin(actor, "piece_creee", "product", productId, { nom: fields.name, exemplaires: variants.length });
  redirect(`/admin/pieces/${productId}?nouvelle=1`);
}

export async function updateProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  const id = text(formData, "id");
  if (!UUID_RE.test(id)) return { error: NOT_FOUND };
  const { fields, fieldErrors, values } = readProduct(formData);
  if (!fields) return { fieldErrors, values };
  const supabase = await createClient();
  const { category, ...changes } = fields;
  const category_id = await categoryId(supabase, category);
  if (!category_id) return { error: GENERIC_ERROR, values };
  const { data: saved, error } = await supabase.from("products").update({ ...changes, category_id }).eq("id", id).select("id").maybeSingle();
  if (error || !saved) {
    if (error) console.error("[articles] modification :", error.message);
    return { error: error ? GENERIC_ERROR : NOT_FOUND, values };
  }
  await logAdmin(actor, "piece_modifiee", "product", id, { nom: fields.name });
  refresh();
  return { success: "Modifications enregistrées." };
}

/**
 * Met en ligne, repasse en brouillon ou archive un article.
 * Mise en ligne : il faut une catégorie, un prix, une description, au moins un exemplaire en stock et au moins une photo.
 */
export async function setProductStatus(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  const id = text(formData, "id");
  if (!UUID_RE.test(id)) return { error: NOT_FOUND };
  const status = text(formData, "status") as ProductStatus;
  if (!["brouillon", "publiee", "archivee"].includes(status)) return { error: GENERIC_ERROR };
  const supabase = await createClient();

  if (status === "publiee") {
    const { data: p } = await supabase
      .from("products")
      .select("price, price_on_request, description, category_id, hanger_image_path, product_variants(stock_qty), product_images(id)")
      .eq("id", id)
      .maybeSingle();
    if (!p) return { error: NOT_FOUND };
    const missing: string[] = [];
    if (!p.category_id) missing.push("une catégorie");
    if (!(p.price > 0) && !p.price_on_request) missing.push("un prix (ou « Prix sur demande »)");
    if (!p.description?.trim()) missing.push("une description");
    if (!p.product_variants.some((v: { stock_qty: number }) => v.stock_qty > 0)) missing.push("un exemplaire en stock");
    if (!p.hanger_image_path && p.product_images.length === 0) missing.push("au moins une photo");
    if (missing.length) return { error: `Pour mettre l'article en ligne, il manque ${missing.join(", ")}.` };
  }

  // Un article supprimé ne change plus de statut (il faut d'abord le restaurer).
  const { data, error } = await supabase.from("products").update({ status }).eq("id", id).is("deleted_at", null).select("name").maybeSingle();
  if (error) return { error: GENERIC_ERROR };
  if (!data) return { error: NOT_FOUND };
  const action = { publiee: "piece_publiee", brouillon: "piece_brouillon", archivee: "piece_archivee" }[status];
  await logAdmin(actor, action, "product", id, { nom: data.name });
  refresh();
  return {
    success: { publiee: "L'article est en ligne.", brouillon: "L'article est repassé en brouillon.", archivee: "Article archivé." }[status],
  };
}

/**
 * Supprime un ou plusieurs articles (champ `id`, répété) : réservé au super admin. La suppression est « douce » :
 * l'article quitte le site, les listes et les paniers, mais reste en base (commandes, ventes, journal) et peut être
 * restauré depuis le filtre « Supprimés ». Un article présent dans une commande en cours est gardé.
 * Depuis la fiche (`depuis=fiche`), retour à la liste.
 */
export async function deleteProducts(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await staff();
  if (actor?.role !== "super_admin") return { error: SUPER_ADMIN_ONLY };
  const ids = [...new Set(formData.getAll("id").map(String))].filter((id) => UUID_RE.test(id));
  if (ids.length === 0) return { error: "Cochez au moins un article." };
  const supabase = await createClient();

  const [{ data, error }, { data: names }] = await Promise.all([
    supabase.rpc("soft_delete_products", { p_ids: ids }),
    supabase.from("products").select("id, name").in("id", ids),
  ]);
  if (error) {
    console.error("[articles] suppression :", error.message);
    return { error: error.message.includes("RESERVE_SUPER_ADMIN") ? SUPER_ADMIN_ONLY : GENERIC_ERROR };
  }
  const result = data as { supprimes: string[]; gardes: string[] };
  const nameOf = new Map((names ?? []).map((p) => [p.id as string, p.name as string]));
  const kept = result.gardes.map((id) => nameOf.get(id) ?? "article");
  const done = result.supprimes.length;

  const keptText = kept.length
    ? `${kept.length > 1 ? "Ces articles sont" : "Cet article est"} dans une commande en cours, ${kept.length > 1 ? "ils sont gardés" : "il est gardé"} : ${kept
        .map((n) => `« ${n} »`)
        .join(", ")}. Réessayez une fois la commande terminée.`
    : "";
  if (done === 0) return { error: keptText || "Article introuvable ou déjà supprimé." };
  if (formData.get("depuis") === "fiche") redirect("/admin/pieces?supprime=1");
  refresh();
  const doneText = done > 1 ? `${done} articles supprimés.` : "Article supprimé.";
  return keptText ? { error: `${doneText} ${keptText}` } : { success: `${doneText} Retrouvez-les dans « Supprimés ».` };
}

/** Restaure un article supprimé (super admin) : il revient en brouillon, à remettre en ligne. */
export async function restoreProduct(formData: FormData) {
  const id = text(formData, "id");
  const actor = await staff();
  if (actor?.role !== "super_admin" || !UUID_RE.test(id)) redirect("/admin/pieces?statut=supprimes&erreur=1");
  const supabase = await createClient();
  const { error } = await supabase.rpc("restore_product", { p_id: id });
  if (error) {
    console.error("[articles] restauration :", error.message);
    redirect("/admin/pieces?statut=supprimes&erreur=1");
  }
  redirect(`/admin/pieces/${id}?restaure=1`);
}

// --- Exemplaires -----------------------------------------------------------------------------------

export async function addVariant(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  const productId = text(formData, "product_id");
  if (!UUID_RE.test(productId)) return { error: NOT_FOUND };
  const values = {
    size: text(formData, "size"),
    age_range: text(formData, "age_range"),
    measurements: text(formData, "measurements"),
    stock_qty: text(formData, "stock_qty"),
  };
  const v = readVariant(values.size, values.age_range, values.measurements, values.stock_qty);
  if (typeof v === "string") return { error: v, values };
  const supabase = await createClient();
  const { count } = await supabase.from("product_variants").select("id", { count: "exact", head: true }).eq("product_id", productId);
  const { data, error } = await supabase
    .from("product_variants")
    .insert({ ...v, product_id: productId, reference: variantReference(), position: count ?? 0 })
    .select("id")
    .single();
  if (error) {
    console.error("[exemplaires] ajout :", error.message);
    return { error: GENERIC_ERROR, values };
  }
  await logAdmin(actor, "exemplaire_ajoute", "variant", data.id, { taille: v.size ?? v.age_range, quantite: v.stock_qty });
  refresh();
  return { success: "Exemplaire ajouté." };
}

/**
 * Modifie un exemplaire. Le stock passe par adjust_stock (journal des mouvements, contrôle des
 * paiements en cours) : une hausse est un « ajout », une baisse une « correction ».
 */
export async function updateVariant(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  const id = text(formData, "id");
  if (!UUID_RE.test(id)) return { error: VARIANT_NOT_FOUND };
  const values = {
    size: text(formData, "size"),
    age_range: text(formData, "age_range"),
    measurements: text(formData, "measurements"),
    stock_qty: text(formData, "stock_qty"),
  };
  const v = readVariant(values.size, values.age_range, values.measurements, values.stock_qty);
  if (typeof v === "string") return { error: v, values };
  const supabase = await createClient();
  const { data: current } = await supabase.from("product_variants").select("stock_qty").eq("id", id).maybeSingle();
  if (!current) return { error: "Exemplaire introuvable.", values };

  const { error } = await supabase
    .from("product_variants")
    .update({ size: v.size, age_range: v.age_range, measurements: v.measurements })
    .eq("id", id);
  if (error) return { error: GENERIC_ERROR, values };

  const delta = v.stock_qty - current.stock_qty;
  if (delta !== 0) {
    const { error: sError } = await supabase.rpc("adjust_stock", {
      p_variant: id,
      p_delta: delta,
      p_type: delta > 0 ? "ajout" : "correction",
      p_note: "Fiche de l'article",
    });
    if (sError) {
      const msg = sError.message.includes("PAIEMENT_EN_COURS")
        ? "Un paiement est en cours sur cet exemplaire : le stock ne peut pas descendre plus bas pour l'instant."
        : GENERIC_ERROR;
      return { error: msg, values };
    }
  }
  refresh();
  return { success: "Exemplaire enregistré." };
}

const VARIANT_DELETE_ERRORS: Record<string, string> = {
  COMMANDE_EN_COURS: "Cet exemplaire est dans une commande en cours : attendez qu'elle soit terminée, ou mettez son stock à 0.",
  PAIEMENT_EN_COURS: "Un client paie cet exemplaire en ce moment : réessayez dans quelques minutes.",
  PIECE_INTROUVABLE: VARIANT_NOT_FOUND,
  RESERVE_SUPER_ADMIN: "Seul le super admin peut supprimer.",
};

/** Supprime un exemplaire (super admin) : son stock passe à 0 et il disparaît du site, mais reste en base. */
export async function deleteVariant(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await staff();
  if (actor?.role !== "super_admin") return { error: SUPER_ADMIN_ONLY };
  const id = text(formData, "id");
  if (!UUID_RE.test(id)) return { error: VARIANT_NOT_FOUND };
  const supabase = await createClient();
  const { error } = await supabase.rpc("soft_delete_variant", { p_variant: id });
  if (error) {
    const code = Object.keys(VARIANT_DELETE_ERRORS).find((k) => error.message.includes(k));
    if (!code) console.error("[exemplaires] suppression :", error.message);
    return { error: code ? VARIANT_DELETE_ERRORS[code] : GENERIC_ERROR };
  }
  refresh();
  return { success: "Exemplaire supprimé." };
}

/** Restaure un exemplaire supprimé (super admin), sans stock : à remettre ensuite. */
export async function restoreVariant(formData: FormData) {
  const id = text(formData, "id");
  const productId = text(formData, "product_id");
  const page = UUID_RE.test(productId) ? `/admin/pieces/${productId}` : "/admin/pieces";
  const actor = await staff();
  if (actor?.role !== "super_admin" || !UUID_RE.test(id)) redirect(`${page}?erreur=1`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("restore_variant", { p_variant: id });
  if (error) console.error("[exemplaires] restauration :", error.message);
  redirect(error ? `${page}?erreur=1` : page);
}
