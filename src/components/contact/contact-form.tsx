"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, List, MessageCircleMore, Phone, Send, Tag, UserRound } from "lucide-react";
import { WhatsAppIcon } from "@/components/social-links";
import { whatsappLink } from "@/lib/format";

const SUBJECTS = [
  "Une taille ou une disponibilité",
  "Une commande en cours",
  "Le retrait ou la livraison",
  "Le paiement Mobile Money",
  "Une autre demande",
];

const INPUT =
  "w-full rounded-full border border-ligne bg-white px-4 py-2.5 text-[15px] text-encre outline-none transition placeholder:text-gris/70 focus:border-rose-vif focus:ring-3 focus:ring-rose-vif/15";

/**
 * « Envoyez-nous un message » : la relation client passe par WhatsApp (cahier des charges).
 * Le formulaire compose le message et l'ouvre dans WhatsApp, adressé au numéro de la boutique ; rien n'est stocké sur le site.
 */
export function ContactForm({ phone }: { phone: string }) {
  // Lien du message préparé : le navigateur peut bloquer la nouvelle fenêtre sans le dire, d'où un lien de secours.
  const [link, setLink] = useState<string | null>(null);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    const [name, tel, subject, article, message] = ["nom", "telephone", "sujet", "article", "message"].map(value);
    if (!name || !subject || !message) return;

    const lines = ["Bonjour Lapoopyy Store !", "", `Sujet : ${subject}`];
    if (article) lines.push(`Article : ${article}`);
    lines.push("", message, "", tel ? `${name} · ${tel}` : name);
    const url = whatsappLink(phone, lines.join("\n"));
    window.open(url, "_blank", "noopener,noreferrer");
    setLink(url);
  }

  return (
    <form onSubmit={onSubmit} className="rounded-[1.75rem] bg-[#f6f7fb] p-5 sm:p-7">
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <Row icon={<UserRound className="text-marine" />} label="Nom et prénom" htmlFor="contact-nom" required>
          <input id="contact-nom" name="nom" required maxLength={80} autoComplete="name" placeholder="Votre nom et prénom" className={INPUT} />
        </Row>
        <Row icon={<Phone className="text-ciel-fonce" />} label="Téléphone" htmlFor="contact-telephone">
          <input
            id="contact-telephone"
            name="telephone"
            type="tel"
            inputMode="tel"
            maxLength={30}
            autoComplete="tel"
            placeholder="Pour être rappelé"
            className={INPUT}
          />
        </Row>
        <Row icon={<List className="text-marine" />} label="Sujet" htmlFor="contact-sujet" required>
          <div className="relative">
            <select id="contact-sujet" name="sujet" required defaultValue="" className={`${INPUT} appearance-none pr-10 invalid:text-gris/70`}>
              <option value="" disabled>
                Sélectionnez un sujet
              </option>
              {SUBJECTS.map((s) => (
                <option key={s} className="text-encre">
                  {s}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-marine" aria-hidden />
          </div>
        </Row>
        <Row icon={<Tag className="text-rose-vif" />} label="Article concerné" htmlFor="contact-article">
          <input id="contact-article" name="article" maxLength={80} placeholder="Ex. : Robe fleurie à volants" className={INPUT} />
        </Row>
        <Row icon={<MessageCircleMore className="text-ciel-fonce" />} label="Votre message" htmlFor="contact-message" required top className="sm:col-span-2">
          <textarea
            id="contact-message"
            name="message"
            required
            rows={3}
            maxLength={1000}
            placeholder="Écrivez votre message ici…"
            className={`${INPUT} min-h-24 resize-y rounded-2xl leading-relaxed`}
          />
        </Row>
      </div>

      <button
        type="submit"
        className="mx-auto mt-6 flex w-full items-center justify-center gap-2.5 rounded-full bg-[linear-gradient(90deg,#ff2d8f_0%,#e0177f_100%)] px-8 py-3.5 text-lg font-extrabold text-white shadow-lg shadow-rose-vif/30 transition hover:brightness-105 sm:w-[90%]"
      >
        <Send className="size-5" aria-hidden />
        Envoyer le message
      </button>

      <p role="status" className={`mt-4 flex items-start justify-center gap-2 text-center text-sm ${link ? "font-bold text-vert-fonce" : "text-gris"}`}>
        <WhatsAppIcon className="mt-px size-4 shrink-0 text-[#1faa53]" />
        {link ? (
          <span>
            Votre message est prêt dans WhatsApp : appuyez sur « Envoyer ».{" "}
            <a href={link} target="_blank" rel="noopener noreferrer" className="underline">
              WhatsApp ne s&apos;est pas ouvert ? Touchez ici.
            </a>
          </span>
        ) : (
          "Votre message s'ouvre dans WhatsApp, prêt à être envoyé à la boutique."
        )}
      </p>
    </form>
  );
}

function Row({
  icon,
  label,
  htmlFor,
  required = false,
  top = false,
  className = "",
  children,
}: {
  icon: ReactNode;
  label: string;
  htmlFor: string;
  required?: boolean;
  /** Icône à la hauteur de l'intitulé (zone de texte) plutôt qu'entre l'intitulé et le champ. */
  top?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <span className={`shrink-0 [&>svg]:size-6 ${top ? "" : "mt-6"}`} aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-extrabold text-marine">
          {label}
          {required && <span className="text-rose-vif"> *</span>}
        </label>
        {children}
      </div>
    </div>
  );
}
