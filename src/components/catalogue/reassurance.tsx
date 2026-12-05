import { Headset, ShieldCheck, Store, Truck } from "lucide-react";
import { MOBILE_MONEY_OPERATORS } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";

/** Bandeau de confiance (maquettes) : livraison, paiement, retrait, assistance. Le numéro vient du back-office. */
export async function Reassurance() {
  const { phoneDisplay } = await getShopInfo();
  const phone = phoneDisplay.replace(/ /g, "\u00a0"); // espaces insécables : le numéro ne se coupe pas
  const items = [
    { icon: Truck, title: "Livraison rapide", text: "par coursier partenaire", tone: "text-rose-vif" },
    { icon: ShieldCheck, title: "Paiement sécurisé", text: `Mobile Money (${MOBILE_MONEY_OPERATORS.join(", ")})`, tone: "text-ciel-vif" },
    { icon: Store, title: "Retrait en boutique", text: "à Cotonou", tone: "text-[#f5a000]" },
    { icon: Headset, title: "Assistance client", text: `WhatsApp : ${phone}`, tone: "text-ciel-fonce" },
  ];
  return (
    <ul className="grid grid-cols-1 gap-4 rounded-3xl bg-[linear-gradient(90deg,#fdf0f7,#f4f0fd)] px-5 py-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:px-2">
      {items.map(({ icon: Icon, title, text, tone }) => (
        <li key={title} className="flex items-center gap-3.5 lg:border-l lg:border-marine/10 lg:px-5 lg:first:border-l-0">
          <Icon className={`size-9 shrink-0 ${tone}`} strokeWidth={1.6} aria-hidden />
          <span className="min-w-0 leading-snug">
            <span className="block font-titre text-[17px] font-bold text-marine">{title}</span>
            <span className="block text-sm text-encre/75">{text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
