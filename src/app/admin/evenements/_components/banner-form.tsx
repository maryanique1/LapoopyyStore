"use client";

import { useActionState, useRef, useState, type ReactNode } from "react";
import { BadgePercent, Megaphone, PackageOpen, Radio } from "lucide-react";
import { Field, FormMessage, SubmitButton, TextAreaField } from "@/components/forms";
import { BannerPreview } from "@/components/site-banner";
import { initialFormState } from "@/lib/auth/form-state";
import {
  BANNER_KINDS,
  BANNER_TONES,
  DEFAULT_BUTTON,
  DEFAULT_TONE,
  fromBeninInput,
  KIND_LABEL,
  LIVE_AFTER_HOURS,
  PLATFORMS,
  PRIORITY_LABEL,
  TONE_LABEL,
  type Banner,
  type BannerKind,
  type BannerTone,
} from "@/lib/banners";
import { saveBanner } from "../actions";

/** Valeurs du formulaire ; les dates au format des champs « date et heure », à l'heure du Bénin. */
export type BannerInitial = {
  id?: string;
  kind: BannerKind;
  title: string;
  message: string;
  platform: string;
  link_url: string;
  button_label: string;
  tone: BannerTone;
  starts_at: string;
  ends_at: string;
  display_from: string;
  display_until: string;
  priority: string;
  is_active: boolean;
};

const KIND_ICON: Record<BannerKind, ReactNode> = {
  live: <Radio />,
  promotion: <BadgePercent />,
  destockage: <PackageOpen />,
  annonce: <Megaphone />,
};

const KIND_HINT: Record<BannerKind, string> = {
  live: "Un direct sur un réseau",
  promotion: "Une offre, des prix réduits",
  destockage: "Des articles à petit prix",
  annonce: "Une nouvelle, un horaire…",
};

const TITLE_EXAMPLE: Record<BannerKind, string> = {
  live: "Ex. : Live spécial Noël",
  promotion: "Ex. : -20 % sur toutes les robes",
  destockage: "Ex. : Grand déstockage d'été",
  annonce: "Ex. : Nouvelle collection en boutique",
};

const SWATCH: Record<BannerTone, string> = {
  rose: "bg-[#e0177f]",
  jaune: "bg-jaune-vif",
  ciel: "bg-ciel-vif",
  vert: "bg-vert-vif",
  marine: "bg-marine",
};

type Moment = "maintenant" | "avant" | "pendant" | "apres";
const HOUR = 60 * 60 * 1000;

/**
 * Création et modification d'un événement, avec l'aperçu de la bannière : tel qu'à l'instant, ou avant, pendant
 * et après l'événement (un live passe de « À venir » à « En direct », puis « Terminé »).
 */
export function BannerForm({ initial, now }: { initial: BannerInitial; now: number }) {
  const [state, action] = useActionState(saveBanner, initialFormState);
  const v = state.values;
  const e = state.fieldErrors ?? {};
  const val = (k: Exclude<keyof BannerInitial, "id" | "is_active">) => v?.[k] ?? initial[k];

  const [draft, setDraft] = useState<Record<string, string>>(() => ({ ...initial, is_active: initial.is_active ? "1" : "0" }));
  const [kind, setKind] = useState<BannerKind>(initial.kind);
  const [tone, setTone] = useState<BannerTone>(initial.tone);
  const [toneChosen, setToneChosen] = useState(Boolean(initial.id));
  const [moment, setMoment] = useState<Moment>("maintenant");
  const formRef = useRef<HTMLFormElement>(null);

  // L'aperçu : les valeurs du formulaire, avec des dates d'exemple tant qu'elles manquent.
  const startsAt = fromBeninInput(draft.starts_at ?? "") ?? new Date(now + 24 * HOUR).toISOString();
  const endsAtRaw = fromBeninInput(draft.ends_at ?? "");
  const endsAt = endsAtRaw && endsAtRaw > startsAt ? endsAtRaw : new Date(Date.parse(startsAt) + 2 * HOUR).toISOString();
  const platform = kind === "live" ? draft.platform?.trim() || null : null;
  const preview: Banner = {
    id: "apercu",
    kind,
    title: draft.title?.trim() || TITLE_EXAMPLE[kind].replace("Ex. : ", ""),
    message: draft.message?.trim() || null,
    platform,
    // Un live sans lien prend celui du réseau : le bouton paraît.
    linkUrl: draft.link_url?.trim() || (platform ? "#" : null),
    buttonLabel: draft.button_label?.trim() || null,
    tone,
    startsAt,
    endsAt,
    displayFrom: startsAt,
    displayUntil: endsAt,
    priority: Number(draft.priority) || 2,
  };
  const at: Record<Moment, number> = {
    maintenant: now,
    avant: Date.parse(startsAt) - 3 * HOUR,
    pendant: Date.parse(startsAt) + 60 * 1000,
    apres: Date.parse(endsAt) + 60 * 1000,
  };
  const momentLabel: Record<Moment, string> =
    kind === "live"
      ? { maintenant: "Maintenant", avant: "À venir", pendant: "En direct", apres: "Terminé" }
      : { maintenant: "Maintenant", avant: "Avant", pendant: "Pendant", apres: "Après la fin" };

  // Les boutons radio ne sont pas pilotés par React : après une erreur, le formulaire est remis aux valeurs envoyées
  // (state.values), et l'état ci-dessus suit leurs changements pour l'aperçu.
  function chooseKind(k: BannerKind) {
    setKind(k);
    if (toneChosen) return;
    setTone(DEFAULT_TONE[k]);
    const tones = formRef.current?.elements.namedItem("tone");
    if (tones instanceof RadioNodeList) tones.value = DEFAULT_TONE[k];
  }

  return (
    <form
      ref={formRef}
      action={action}
      noValidate
      className="space-y-6"
      onChange={(ev) => setDraft(Object.fromEntries([...new FormData(ev.currentTarget)].map(([k, x]) => [k, String(x)])))}
    >
      {initial.id && <input type="hidden" name="id" value={initial.id} />}

      <section aria-label="Aperçu" className="sticky top-2 z-10 -mx-1 rounded-2xl bg-white/95 p-1 backdrop-blur-sm">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-encre">Aperçu sur le site</p>
          <div className="flex flex-wrap gap-1 rounded-full bg-[#f1f3f8] p-1" role="group" aria-label="Moment de l'aperçu">
            {(Object.keys(momentLabel) as Moment[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMoment(m)}
                aria-pressed={moment === m}
                className={`rounded-full px-3 py-1 text-xs font-extrabold transition ${moment === m ? "bg-white text-marine shadow-sm" : "text-gris hover:text-encre"}`}
              >
                {momentLabel[m]}
              </button>
            ))}
          </div>
        </div>
        <BannerPreview banner={preview} now={at[moment]} />
      </section>

      <FormMessage error={state.error} success={state.success} />

      <fieldset>
        <legend className="mb-2 block text-sm font-bold text-encre">Type d&apos;événement</legend>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {BANNER_KINDS.map((k) => (
            <label key={k} className="cursor-pointer">
              <input type="radio" name="kind" value={k} defaultChecked={val("kind") === k} onChange={() => chooseKind(k)} className="peer sr-only" />
              <span className="flex h-full items-start gap-2.5 rounded-xl border border-ligne bg-white px-3 py-2.5 text-gris transition peer-checked:border-rose-vif peer-checked:bg-rose-pale peer-checked:text-rose-fonce peer-focus-visible:ring-4 peer-focus-visible:ring-ciel/20 [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0">
                {KIND_ICON[k]}
                <span className="leading-tight">
                  <span className="block font-bold">{KIND_LABEL[k]}</span>
                  <span className="mt-0.5 block text-xs font-semibold opacity-80">{KIND_HINT[k]}</span>
                </span>
              </span>
            </label>
          ))}
        </div>
        {e.kind && <p className="mt-1.5 text-sm font-semibold text-rose-fonce">{e.kind}</p>}
      </fieldset>

      <Field label="Titre" name="title" required maxLength={80} placeholder={TITLE_EXAMPLE[kind]} defaultValue={val("title")} error={e.title} />

      <TextAreaField
        label="Message (facultatif)"
        name="message"
        maxLength={200}
        rows={2}
        hint="Une phrase de plus, à côté du titre sur ordinateur. Ex. : « Nouveautés, questions en direct et petits prix »."
        defaultValue={val("message")}
        error={e.message}
      />

      <div className={kind === "live" ? "" : "hidden"}>
        <Field
          label="Plateforme du live"
          name="platform"
          list="plateformes-live"
          maxLength={30}
          placeholder="TikTok, Facebook, Instagram…"
          hint="Le logo du réseau paraît sur la bannière."
          defaultValue={val("platform")}
          error={e.platform}
        />
        <datalist id="plateformes-live">
          {PLATFORMS.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </div>

      <fieldset className="rounded-2xl bg-[#f6f7fa] p-4">
        <legend className="sr-only">Dates de l&apos;événement</legend>
        <p className="mb-3 text-sm font-bold text-encre">{kind === "live" ? "Le live" : "L'événement"} (heure du Bénin)</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Début" name="starts_at" type="datetime-local" required defaultValue={val("starts_at")} error={e.starts_at} />
          <Field label="Fin" name="ends_at" type="datetime-local" required defaultValue={val("ends_at")} error={e.ends_at} />
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_14rem]">
        <Field
          label="Lien du bouton (facultatif)"
          name="link_url"
          maxLength={300}
          placeholder="/catalogue ou https://…"
          hint={
            kind === "live"
              ? "Vide : la page du réseau choisi, réglée dans « Paramètres boutique »."
              : "Une page du site (/catalogue?categorie=filles) ou une adresse https. Vide : pas de bouton."
          }
          defaultValue={val("link_url")}
          error={e.link_url}
        />
        <Field label="Texte du bouton" name="button_label" maxLength={30} placeholder={DEFAULT_BUTTON[kind]} defaultValue={val("button_label")} error={e.button_label} />
      </div>

      <fieldset className="rounded-2xl bg-[#f6f7fa] p-4">
        <legend className="sr-only">Affichage de la bannière</legend>
        <p className="text-sm font-bold text-encre">Affichage de la bannière (heure du Bénin)</p>
        <p className="mb-3 mt-0.5 text-sm text-gris">
          Publication et retrait se font tout seuls.{" "}
          {kind === "live"
            ? `Vide : affichée dès l'enregistrement, retirée ${LIVE_AFTER_HOURS} h après la fin du live (elle dit alors « Terminé »).`
            : "Vide : affichée dès l'enregistrement, retirée à la fin de l'événement."}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Afficher à partir du" name="display_from" type="datetime-local" defaultValue={val("display_from")} error={e.display_from} />
          <Field label="Retirer le" name="display_until" type="datetime-local" defaultValue={val("display_until")} error={e.display_until} />
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <fieldset>
          <legend className="mb-2 block text-sm font-bold text-encre">Couleur</legend>
          <div className="flex flex-wrap gap-2">
            {BANNER_TONES.map((t) => (
              <label key={t} className="cursor-pointer" title={TONE_LABEL[t]}>
                <input
                  type="radio"
                  name="tone"
                  value={t}
                  defaultChecked={val("tone") === t}
                  onChange={() => {
                    setTone(t);
                    setToneChosen(true);
                  }}
                  className="peer sr-only"
                />
                <span className="sr-only">{TONE_LABEL[t]}</span>
                <span
                  aria-hidden
                  className={`block size-10 rounded-full ring-2 ring-transparent ring-offset-2 transition peer-checked:ring-marine peer-focus-visible:ring-ciel ${SWATCH[t]}`}
                />
              </label>
            ))}
          </div>
          {e.tone && <p className="mt-1.5 text-sm font-semibold text-rose-fonce">{e.tone}</p>}
        </fieldset>

        <fieldset>
          <legend className="mb-2 block text-sm font-bold text-encre">Priorité d&apos;affichage</legend>
          <div className="flex gap-2">
            {[3, 2, 1].map((p) => (
              <label key={p} className="flex-1 cursor-pointer">
                <input type="radio" name="priority" value={p} defaultChecked={val("priority") === String(p)} className="peer sr-only" />
                <span className="block rounded-xl border border-ligne bg-white px-3 py-2.5 text-center text-sm font-bold text-gris transition peer-checked:border-marine peer-checked:bg-marine peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-ciel/20">
                  {PRIORITY_LABEL[p]}
                </span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-sm text-gris">Plusieurs bannières en même temps : elles défilent, la plus prioritaire d&apos;abord.</p>
          {e.priority && <p className="mt-1.5 text-sm font-semibold text-rose-fonce">{e.priority}</p>}
        </fieldset>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-vert-pale p-3 text-sm text-encre">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={v ? v.is_active === "1" : initial.is_active}
          className="mt-0.5 size-5 shrink-0 accent-vert-fonce"
        />
        <span>
          <b>Activé</b> : la bannière paraît aux dates prévues. Décochez pour la retirer du site sans la supprimer.
        </span>
      </label>

      <SubmitButton pendingLabel="Enregistrement…" className="w-full sm:w-auto">
        {initial.id ? "Enregistrer" : "Créer l'événement"}
      </SubmitButton>
    </form>
  );
}
