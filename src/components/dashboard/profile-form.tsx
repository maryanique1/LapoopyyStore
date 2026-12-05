"use client";

import { useActionState } from "react";
import { Checkbox, Field, FormMessage, SubmitButton } from "@/components/forms";
import { updateProfile } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/form-state";

type Props = {
  fullName: string;
  whatsapp: string;
  deliveryArea: string;
  whatsappOptIn: boolean;
  /** Compte de l'équipe : pas d'adresse de livraison ni d'alertes panier (pas d'espace client). */
  staff?: boolean;
};

export function ProfileForm(profile: Props) {
  const [state, action] = useActionState(updateProfile, initialFormState);
  const v = state.values;

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage error={state.error} success={state.success} />
      <Field
        label="Nom et prénom"
        name="full_name"
        autoComplete="name"
        required
        maxLength={80}
        defaultValue={v?.full_name ?? profile.fullName}
        error={state.fieldErrors?.full_name}
      />
      <Field
        label="Numéro WhatsApp"
        name="whatsapp"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        required
        defaultValue={v?.whatsapp ?? profile.whatsapp}
        error={state.fieldErrors?.whatsapp}
      />
      {!profile.staff && (
        <>
          <Field
            label="Quartier ou adresse de livraison"
            name="delivery_area"
            autoComplete="street-address"
            maxLength={200}
            placeholder="Ex. : Cotonou, Fidjrossè"
            hint="Facultatif : utile si vous choisissez la livraison par coursier."
            defaultValue={v?.delivery_area ?? profile.deliveryArea}
            error={state.fieldErrors?.delivery_area}
          />
          <Checkbox name="whatsapp_opt_in" defaultChecked={v ? v.whatsapp_opt_in === "on" : profile.whatsappOptIn}>
            Recevoir sur WhatsApp les alertes sur les pièces de mon panier.
          </Checkbox>
        </>
      )}
      <SubmitButton pendingLabel="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}
