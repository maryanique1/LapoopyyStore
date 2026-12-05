"use client";

import { useActionState, useState } from "react";
import { MessageCircle, Smartphone, Store, Truck } from "lucide-react";
import { Checkbox, Field, FormMessage, SubmitButton } from "@/components/forms";
import { placeOrder, type ActionState } from "@/lib/orders/actions";

type Props = {
  article: string;
  defaults: { contact_name: string; contact_phone: string; delivery_area: string };
  lockMinutes: number;
};

/** Coordonnées, retrait ou coursier, payer maintenant ou être contacté, conditions. */
export function CheckoutForm({ article, defaults, lockMinutes }: Props) {
  const [state, action] = useActionState<ActionState, FormData>(placeOrder, null);
  const v = state?.values;
  const [delivery, setDelivery] = useState(v?.delivery_mode ?? "retrait");
  const [payment, setPayment] = useState(v?.payment_choice ?? "maintenant");

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="article" value={article} />

      <Section title="Vos coordonnées" hint="L'équipe vous écrit sur WhatsApp à ce numéro.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nom" name="contact_name" required maxLength={120} autoComplete="name" defaultValue={v?.contact_name ?? defaults.contact_name} />
          <Field
            label="Numéro WhatsApp"
            name="contact_phone"
            required
            type="tel"
            inputMode="tel"
            maxLength={40}
            autoComplete="tel"
            placeholder="+229 01 …"
            defaultValue={v?.contact_phone ?? defaults.contact_phone}
          />
        </div>
      </Section>

      <Section title="Retrait ou livraison">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Choice name="delivery_mode" value="retrait" current={delivery} onChange={setDelivery} icon={<Store />} title="Retrait en boutique">
            À Fidjrossè, dès que la commande est prête.
          </Choice>
          <Choice name="delivery_mode" value="coursier" current={delivery} onChange={setDelivery} icon={<Truck />} title="Coursier partenaire">
            Livré chez vous ; le coursier se paie à la livraison.
          </Choice>
        </div>
        {delivery === "coursier" && (
          <Field
            className="mt-4"
            label="Quartier et adresse de livraison"
            name="delivery_area"
            required
            maxLength={200}
            placeholder="Ex. : Cadjèhoun, près de la pharmacie…"
            defaultValue={v?.delivery_area ?? defaults.delivery_area}
          />
        )}
      </Section>

      <Section title="Paiement">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Choice name="payment_choice" value="maintenant" current={payment} onChange={setPayment} icon={<Smartphone />} title="Payer maintenant">
            Les numéros mobile money s&apos;affichent : vous avez {lockMinutes} minutes pour payer et envoyer la capture. Les
            articles vous sont gardés pendant ce temps.
          </Choice>
          <Choice name="payment_choice" value="etre_contacte" current={payment} onChange={setPayment} icon={<MessageCircle />} title="Être contacté">
            L&apos;équipe vous écrit sur WhatsApp. En attendant, les articles restent en vente : le premier qui paie l&apos;emporte.
          </Choice>
        </div>
      </Section>

      <Checkbox name="accept_terms" defaultChecked={v?.accept_terms === "on"}>
        J&apos;ai compris que les articles ne sont <b>ni repris ni remboursés</b>, et qu&apos;un article va au premier client qui le
        paie.
      </Checkbox>

      <FormMessage error={state?.error} />
      <SubmitButton pendingLabel="Validation…" className="w-full sm:w-auto sm:px-10">
        Valider la commande
      </SubmitButton>
    </form>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-3xl bg-white p-5 ring-1 ring-ligne sm:p-6">
      <legend className="sr-only">{title}</legend>
      <p className="font-titre text-xl font-bold text-encre" aria-hidden>
        {title}
      </p>
      {hint && <p className="mt-1 text-sm text-gris">{hint}</p>}
      <div className="mt-4">{children}</div>
    </fieldset>
  );
}

function Choice({
  name,
  value,
  current,
  onChange,
  icon,
  title,
  children,
}: {
  name: string;
  value: string;
  current: string;
  onChange: (v: string) => void;
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  const checked = current === value;
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-2xl p-4 ring-2 transition has-[:focus-visible]:ring-ciel ${
        checked ? "bg-jaune-pale ring-jaune" : "bg-white ring-ligne hover:ring-jaune/60"
      }`}
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="sr-only" />
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl [&>svg]:size-5 ${checked ? "bg-jaune text-encre" : "bg-creme text-gris"}`} aria-hidden>
        {icon}
      </span>
      <span>
        <span className="block font-extrabold text-encre">{title}</span>
        <span className="mt-0.5 block text-sm text-gris">{children}</span>
      </span>
    </label>
  );
}
