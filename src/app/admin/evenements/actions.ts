"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { logAdmin } from "@/lib/admin-log";
import { GENERIC_ERROR } from "@/lib/auth/errors";
import type { FormState } from "@/lib/auth/form-state";
import { getCurrentUser, isAdminRole, type CurrentUser } from "@/lib/auth/session";
import {
  BANNER_KINDS,
  BANNER_TONES,
  bannerLink,
  fromBeninInput,
  KIND_LABEL,
  LIVE_AFTER_HOURS,
  toBeninInput,
  type BannerKind,
  type BannerTone,
} from "@/lib/banners";
import { UUID_RE } from "@/lib/order-errors";
import { getShopInfo } from "@/lib/shop";
import { SOCIAL_KEYS, type SocialKey } from "@/lib/shop-settings";
import { BANNERS_TAG } from "@/lib/site-banners";
import { createClient } from "@/lib/supabase/server";

// Événements (bannières du site) : créés, modifiés, activés par toute l'équipe ; supprimés par le super admin.
// Chaque action revérifie le rôle ; la base applique les mêmes règles (RLS, contraintes). Tout va au journal.

const NOT_ALLOWED = "Action réservée à l'équipe de la boutique.";
const NOT_FOUND = "Événement introuvable : il a peut-être été supprimé. Rechargez la page.";

async function staff(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  return user && isAdminRole(user.role) && !user.mustChangePassword ? user : null;
}

function text(formData: FormData, name: string) {
  const v = formData.get(name);
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
}

/** « samedi 12/12 20:00 » pour le journal (heure du Bénin). */
function logDate(iso: string) {
  return toBeninInput(iso).replace("T", " ");
}

type BannerFields = {
  kind: BannerKind;
  title: string;
  message: string | null;
  platform: string | null;
  link_url: string | null;
  button_label: string | null;
  tone: BannerTone;
  starts_at: string;
  ends_at: string;
  display_from: string;
  display_until: string;
  priority: number;
  is_active: boolean;
};

const VALUE_KEYS = [
  "kind",
  "title",
  "message",
  "platform",
  "link_url",
  "button_label",
  "tone",
  "starts_at",
  "ends_at",
  "display_from",
  "display_until",
  "priority",
] as const;

/** Lit et vérifie le formulaire ; les dates sont saisies à l'heure du Bénin. */
async function readBanner(formData: FormData): Promise<{ fields?: BannerFields; fieldErrors: Record<string, string>; values: Record<string, string> }> {
  const values: Record<string, string> = {};
  for (const k of VALUE_KEYS) values[k] = text(formData, k);
  values.is_active = formData.get("is_active") === "on" ? "1" : "0";
  const e: Record<string, string> = {};

  const kind = values.kind as BannerKind;
  if (!BANNER_KINDS.includes(kind)) e.kind = "Choisissez le type d'événement.";
  if (values.title.length < 2 || values.title.length > 80) e.title = "Un titre de 2 à 80 signes, par exemple « Live spécial Noël ».";
  const message = text(formData, "message");
  if (message.length > 200) e.message = "200 signes au plus.";
  const platform = kind === "live" ? values.platform : "";
  if (platform.length > 30) e.platform = "30 signes au plus.";
  const buttonLabel = values.button_label;
  if (buttonLabel.length > 30) e.button_label = "30 signes au plus.";
  const tone = values.tone as BannerTone;
  if (!BANNER_TONES.includes(tone)) e.tone = "Choisissez une couleur.";
  const priority = Number(values.priority);
  if (![1, 2, 3].includes(priority)) e.priority = "Choisissez une priorité.";

  // Le lien : celui saisi ; pour un live sans lien, la page du réseau choisi (« Paramètres boutique »).
  let link = bannerLink(values.link_url);
  if (link === null) e.link_url = "Une page du site (« /catalogue ») ou une adresse en https://…";
  else if (!link && kind === "live" && platform) {
    const key = platform.toLowerCase() as SocialKey;
    if (SOCIAL_KEYS.includes(key)) link = (await getShopInfo()).socials[key] || "";
  }

  // Les dates de l'événement, puis celles de l'affichage (vides : dès maintenant, et retrait automatique).
  const startsAt = fromBeninInput(values.starts_at);
  const endsAt = fromBeninInput(values.ends_at);
  if (!startsAt) e.starts_at = "Indiquez le jour et l'heure du début.";
  if (!endsAt) e.ends_at = "Indiquez le jour et l'heure de la fin.";
  else if (startsAt && endsAt <= startsAt) e.ends_at = "La fin doit venir après le début.";

  const now = new Date().toISOString();
  const displayFrom = values.display_from ? fromBeninInput(values.display_from) : now;
  if (!displayFrom) e.display_from = "Date invalide : laissez vide pour afficher dès maintenant.";
  let displayUntil: string | null = null;
  if (values.display_until) {
    displayUntil = fromBeninInput(values.display_until);
    if (!displayUntil) e.display_until = "Date invalide : laissez vide pour un retrait automatique.";
  } else if (endsAt && !e.ends_at) {
    const after = kind === "live" ? LIVE_AFTER_HOURS * 60 * 60 * 1000 : 0;
    displayUntil = new Date(Date.parse(endsAt) + after).toISOString();
  }
  if (displayFrom && displayUntil && !e.display_until) {
    if (displayUntil <= displayFrom) e.display_until = "Le retrait doit venir après le début de l'affichage.";
    else if (displayUntil <= now) e.display_until = "Cette date est déjà passée : la bannière ne paraîtrait jamais.";
  }

  if (Object.keys(e).length || !startsAt || !endsAt || !displayFrom || !displayUntil || link === null) return { fieldErrors: e, values };
  return {
    fields: {
      kind,
      title: values.title,
      message: message || null,
      platform: platform || null,
      link_url: link || null,
      button_label: link && buttonLabel ? buttonLabel : null,
      tone,
      starts_at: startsAt,
      ends_at: endsAt,
      display_from: displayFrom,
      display_until: displayUntil,
      priority,
      is_active: values.is_active === "1",
    },
    fieldErrors: e,
    values,
  };
}

/** Création (sans id) ou modification d'un événement. Création réussie : sa fiche, avec un message. */
export async function saveBanner(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  const id = text(formData, "id");
  if (id && !UUID_RE.test(id)) return { error: NOT_FOUND };

  const { fields, fieldErrors, values } = await readBanner(formData);
  if (!fields) return { error: "Vérifiez les champs signalés.", fieldErrors, values };

  const supabase = await createClient();
  const query = id
    ? supabase.from("banners").update(fields).eq("id", id).is("deleted_at", null).select("id").maybeSingle()
    : supabase.from("banners").insert(fields).select("id").single();
  const { data, error } = await query;
  if (error) {
    console.error("[événements]", error.message);
    return { error: GENERIC_ERROR, values };
  }
  if (!data) return { error: NOT_FOUND, values };

  await logAdmin(actor, id ? "evenement_modifie" : "evenement_cree", "banner", data.id, {
    titre: fields.title,
    type: KIND_LABEL[fields.kind],
    evenement: `${logDate(fields.starts_at)} → ${logDate(fields.ends_at)}`,
    affichage: `${logDate(fields.display_from)} → ${logDate(fields.display_until)}`,
    active: fields.is_active,
  });
  updateTag(BANNERS_TAG);
  if (!id) redirect(`/admin/evenements/${data.id}?cree=1`);
  return { success: "Événement enregistré : la bannière du site est à jour." };
}

/** Activer ou désactiver un événement depuis la liste ou sa fiche ; retour à la page d'où l'on vient. */
export async function setBannerActive(formData: FormData) {
  const fromCard = text(formData, "depuis") === "fiche";
  const id = text(formData, "id");
  function back(failed = false): never {
    const path = fromCard && UUID_RE.test(id) ? `/admin/evenements/${id}` : "/admin/evenements";
    redirect(`${path}${failed ? "?erreur=1" : ""}`);
  }

  const actor = await staff();
  if (!actor || !UUID_RE.test(id)) back(true);
  const active = formData.get("active") === "1";
  const { data, error } = await (await createClient())
    .from("banners")
    .update({ is_active: active })
    .eq("id", id)
    .is("deleted_at", null)
    .select("title")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("[événements] activation :", error.message);
    back(true);
  }
  await logAdmin(actor, active ? "evenement_active" : "evenement_desactive", "banner", id, { titre: data.title });
  updateTag(BANNERS_TAG);
  back();
}

/** Suppression (super admin) : l'événement quitte le site et la liste, mais reste en base. */
export async function deleteBanner(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await getCurrentUser();
  if (actor?.role !== "super_admin" || actor.mustChangePassword) return { error: "Seul le super admin peut supprimer." };
  const id = text(formData, "id");
  if (!UUID_RE.test(id)) return { error: NOT_FOUND };
  const { error } = await (await createClient()).rpc("set_banner_deleted", { p_banner: id, p_deleted: true });
  if (error) {
    if (error.message.includes("BANNIERE_INTROUVABLE")) return { error: NOT_FOUND };
    console.error("[événements] suppression :", error.message);
    return { error: GENERIC_ERROR };
  }
  updateTag(BANNERS_TAG);
  redirect("/admin/evenements?supprime=1");
}
