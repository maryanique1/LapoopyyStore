"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { logAdmin } from "@/lib/admin-log";
import { GENERIC_ERROR } from "@/lib/auth/errors";
import type { FormState } from "@/lib/auth/form-state";
import { getCurrentUser, isAdminRole, type CurrentUser } from "@/lib/auth/session";
import { AUDIENCES, PRODUCTS_BUCKET, miniPath, randomCode, slugify, type ProductStatus } from "@/lib/catalogue";
import { UUID_RE } from "@/lib/order-errors";
import { publicationKeepMessage, publicationMissingMessage } from "@/lib/publication";
import { CATALOGUE_TAG } from "@/lib/catalogue-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Identifiant en base d'une catégorie (par son adresse), masquée comprise ; null si elle n'existe pas. */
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
const CHOOSE_CATEGORY = "Choisissez la catégorie de l'article.";

/** Le catalogue public est en cache : chaque modification le rafraîchit (et réaffiche la page, comme refresh). */
function catalogueChanged() {
  updateTag(CATALOGUE_TAG);
}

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
  if (!/^[a-z0-9-]{1,60}$/.test(values.category)) fieldErrors.category = CHOOSE_CATEGORY;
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
  if (!category_id) return { fieldErrors: { category: CHOOSE_CATEGORY }, values };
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
    // Pas de référence ici : la base donne la suivante (LP-211, puis LP-211-2 pour une autre taille).
    .insert(variants.map((v, i) => ({ ...v, product_id: productId, position: i })));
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
  if (!category_id) return { fieldErrors: { category: CHOOSE_CATEGORY }, values };
  const { data: saved, error } = await supabase.from("products").update({ ...changes, category_id }).eq("id", id).select("id").maybeSingle();
  if (error || !saved) {
    const kept = error ? publicationKeepMessage(error.message) : null;
    if (error && !kept) console.error("[articles] modification :", error.message);
    return { error: kept ?? (error ? GENERIC_ERROR : NOT_FOUND), values };
  }
  await logAdmin(actor, "piece_modifiee", "product", id, { nom: fields.name });
  catalogueChanged();
  return { success: "Modifications enregistrées." };
}

/**
 * Met en ligne, repasse en brouillon ou archive un article.
 * Mise en ligne : il faut une catégorie, un prix, au moins un exemplaire en stock et au moins une photo (la description
 * est conseillée). La base revérifie ces règles, et les garde vraies tant que l'article est en ligne.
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
      .select("price, price_on_request, category_id, hanger_image_path, product_variants(stock_qty, deleted_at), product_images(id)")
      .eq("id", id)
      .maybeSingle();
    if (!p) return { error: NOT_FOUND };
    const missing: string[] = [];
    if (!p.category_id) missing.push("une catégorie");
    if (!(p.price > 0) && !p.price_on_request) missing.push("un prix (ou « Prix sur demande »)");
    if (!p.product_variants.some((v: { stock_qty: number; deleted_at: string | null }) => v.stock_qty > 0 && !v.deleted_at)) missing.push("un exemplaire en stock");
    if (!p.hanger_image_path && p.product_images.length === 0) missing.push("au moins une photo");
    if (missing.length) return { error: `Pour mettre l'article en ligne, il manque ${missing.join(", ")}.` };
  }

  // Un article supprimé ne change plus de statut (il faut d'abord le restaurer).
  const { data, error } = await supabase.from("products").update({ status }).eq("id", id).is("deleted_at", null).select("name").maybeSingle();
  if (error) return { error: publicationMissingMessage(error.message) ?? GENERIC_ERROR };
  if (!data) return { error: NOT_FOUND };
  const action = { publiee: "piece_publiee", brouillon: "piece_brouillon", archivee: "piece_archivee" }[status];
  await logAdmin(actor, action, "product", id, { nom: data.name });
  catalogueChanged();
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
  catalogueChanged();
  if (formData.get("depuis") === "fiche") redirect("/admin/pieces?supprime=1");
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
    .insert({ ...v, product_id: productId, position: count ?? 0 })
    .select("id")
    .single();
  if (error) {
    console.error("[exemplaires] ajout :", error.message);
    return { error: GENERIC_ERROR, values };
  }
  await logAdmin(actor, "exemplaire_ajoute", "variant", data.id, { taille: v.size ?? v.age_range, quantite: v.stock_qty });
  catalogueChanged();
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
  // Tailles et stock cible en une seule transaction : si le stock est refusé, rien n'est enregistré.
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_variant", {
    p_variant: id,
    p_size: v.size ?? "",
    p_age_range: v.age_range ?? "",
    p_measurements: v.measurements ?? "",
    p_stock: v.stock_qty,
  });
  if (error) {
    const msg = error.message.includes("PAIEMENT_EN_COURS")
      ? "Un paiement est en cours sur cet exemplaire : le stock ne peut pas descendre plus bas pour l'instant. Rien n'a été enregistré."
      : error.message.includes("PIECE_INTROUVABLE")
        ? VARIANT_NOT_FOUND
        : GENERIC_ERROR;
    if (msg === GENERIC_ERROR) console.error("[exemplaires] modification :", error.message);
    return { error: msg, values };
  }
  catalogueChanged();
  return { success: "Exemplaire enregistré." };
}

const VARIANT_DELETE_ERRORS: Record<string, string> = {
  COMMANDE_EN_COURS: "Cet exemplaire est dans une commande en cours : attendez qu'elle soit terminée, ou mettez son stock à 0.",
  PAIEMENT_EN_COURS: "Un client paie cet exemplaire en ce moment : réessayez dans quelques minutes.",
  PIECE_INTROUVABLE: VARIANT_NOT_FOUND,
  RESERVE_SUPER_ADMIN: "Seul le super admin peut supprimer.",
  PUBLICATION_INCOMPLETE:
    "C'est le dernier exemplaire d'un article en ligne : retirez d'abord l'article du site (« Retirer du site »), ou supprimez l'article entier.",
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
  catalogueChanged();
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
  else catalogueChanged();
  redirect(error ? `${page}?erreur=1` : page);
}

// --- Photos -------------------------------------------------------------------------------------------
// Le navigateur envoie les fichiers (réduits) dans le stockage ; ces actions les enregistrent sur l'article,
// écrivent dans le journal et effacent les fichiers qui ne servent plus (ou que la base a refusés).

export type PhotoResult = { error?: string };

/** Fichier d'un article : {id}/{cintre|details|360}/{nom}.{ext}, tel que l'écrit la fiche de l'article. */
const PHOTO_PATH_RE = /^[0-9a-f-]{36}\/(cintre|details|360)\/[a-f0-9]{12}\.(webp|jpg)$/;

function photoPathOk(productId: string, path: string) {
  return path.startsWith(`${productId}/`) && PHOTO_PATH_RE.test(path);
}

async function removePhotoFiles(supabase: Supabase, paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(PRODUCTS_BUCKET).remove(paths.flatMap((p) => [p, miniPath(p)]));
  if (error) console.error("[photos] fichiers :", error.message);
}

/** Photo sur cintre (nouvelle ou remplacée). Refusée : le fichier envoyé est effacé. Remplacée : l'ancien aussi. */
export async function setHangerPhoto(productId: string, path: string): Promise<PhotoResult> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  if (!UUID_RE.test(productId) || !photoPathOk(productId, path)) return { error: GENERIC_ERROR };
  const supabase = await createClient();
  const { data: before } = await supabase.from("products").select("hanger_image_path").eq("id", productId).maybeSingle();
  const { data, error } = await supabase.from("products").update({ hanger_image_path: path }).eq("id", productId).select("name").maybeSingle();
  if (error || !data) {
    if (error) console.error("[photos] cintre :", error.message);
    await removePhotoFiles(supabase, [path]);
    return { error: error ? GENERIC_ERROR : NOT_FOUND };
  }
  const old = before?.hanger_image_path as string | null | undefined;
  if (old && old !== path) await removePhotoFiles(supabase, [old]);
  await logAdmin(actor, old ? "photo_cintre_remplacee" : "photo_cintre_ajoutee", "product", productId, { nom: data.name });
  catalogueChanged();
  return {};
}

/** Retire la photo sur cintre (fichier compris). Un article en ligne garde au moins une photo. */
export async function removeHangerPhoto(productId: string): Promise<PhotoResult> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  if (!UUID_RE.test(productId)) return { error: NOT_FOUND };
  const supabase = await createClient();
  const { data: before } = await supabase.from("products").select("name, hanger_image_path").eq("id", productId).maybeSingle();
  if (!before) return { error: NOT_FOUND };
  const { error } = await supabase.from("products").update({ hanger_image_path: null }).eq("id", productId);
  if (error) {
    const kept = publicationKeepMessage(error.message);
    if (!kept) console.error("[photos] retrait du cintre :", error.message);
    return { error: kept ?? GENERIC_ERROR };
  }
  if (before.hanger_image_path) await removePhotoFiles(supabase, [before.hanger_image_path as string]);
  await logAdmin(actor, "photo_cintre_retiree", "product", productId, { nom: before.name });
  catalogueChanged();
  return {};
}

/** Photos de détail ou vues du 360°, ajoutées à la suite. Refusées : les fichiers envoyés sont effacés. */
export async function addProductPhotos(productId: string, kind: "detail" | "vue_360", paths: string[]): Promise<PhotoResult> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  if (!UUID_RE.test(productId) || !["detail", "vue_360"].includes(kind) || paths.length === 0 || paths.length > 72 || !paths.every((p) => photoPathOk(productId, p))) {
    return { error: GENERIC_ERROR };
  }
  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase.from("product_images").select("id, position").eq("product_id", productId).eq("kind", kind).order("position");
  if (readError) {
    await removePhotoFiles(supabase, paths);
    return { error: GENERIC_ERROR };
  }
  const start = existing.reduce((m, r) => Math.max(m, (r.position as number) + 1), 0);
  const { error } = await supabase.from("product_images").insert(paths.map((path, i) => ({ product_id: productId, kind, path, position: start + i })));
  if (error) {
    console.error("[photos] ajout :", error.message);
    await removePhotoFiles(supabase, paths);
    return { error: GENERIC_ERROR };
  }
  if (kind === "vue_360") {
    // Vues renumérotées dans l'ordre, et angle de chacune sur le tour complet.
    const { data: frames } = await supabase.from("product_images").select("id").eq("product_id", productId).eq("kind", "vue_360").order("position");
    const all = frames ?? [];
    const results = await Promise.all(
      all.map((r, k) => supabase.from("product_images").update({ angle: Math.floor((k * 360) / all.length), position: k }).eq("id", r.id)),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) console.error("[photos] ordre des vues :", failed.error.message);
  }
  await logAdmin(actor, "photos_ajoutees", "product", productId, { type: kind === "vue_360" ? "vues 360°" : "détails", nombre: paths.length });
  catalogueChanged();
  return {};
}

/** Supprime des photos de détail ou des vues (fichiers compris). Un article en ligne garde au moins une photo. */
export async function removeProductPhotos(productId: string, ids: string[]): Promise<PhotoResult> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  if (!UUID_RE.test(productId) || ids.length === 0 || ids.length > 100 || !ids.every((id) => UUID_RE.test(id))) return { error: GENERIC_ERROR };
  const supabase = await createClient();
  const { data: rows, error: readError } = await supabase.from("product_images").select("id, path, kind").eq("product_id", productId).in("id", ids);
  if (readError) return { error: GENERIC_ERROR };
  if (!rows?.length) return { error: "Photo introuvable : rechargez la page." };
  const { error } = await supabase.from("product_images").delete().eq("product_id", productId).in("id", rows.map((r) => r.id));
  if (error) {
    const kept = publicationKeepMessage(error.message);
    if (!kept) console.error("[photos] suppression :", error.message);
    return { error: kept ?? GENERIC_ERROR };
  }
  await removePhotoFiles(supabase, rows.map((r) => r.path as string));
  await logAdmin(actor, "photos_supprimees", "product", productId, {
    type: rows[0].kind === "vue_360" ? "vues 360°" : "détails",
    nombre: rows.length,
  });
  catalogueChanged();
  return {};
}
