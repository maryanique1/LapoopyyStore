import { Award, Headset, ShieldCheck, Store, Truck } from "lucide-react";

// Textes de la page À propos partagés par le film « Ce qui nous anime » et sa version en texte
// (lecteurs d'écran, appareils qui demandent moins d'animations).

export const MISSION = {
  title: "Notre mission",
  text: "Habiller vos enfants avec des articles tendance, confortables et de qualité, à des prix accessibles.",
  words: ["Tendance", "Confortable", "De qualité", "À prix accessibles"],
};

export const VISION = {
  title: "Notre vision",
  text: "Devenir une référence de la mode enfantine en Afrique, en offrant une expérience d'achat simple, rapide et sécurisée.",
  words: ["Simple", "Rapide", "Sécurisée"],
};

export const VALUES = ["Qualité et durabilité", "Sécurité des achats", "Satisfaction client", "Accessibilité et proximité"];

export const REASONS = [
  { icon: Truck, title: "Livraison rapide", text: "par coursier partenaire" },
  { icon: ShieldCheck, title: "Paiement sécurisé", text: "Mobile Money (MTN, Moov, Celtiis)" },
  { icon: Store, title: "Retrait en boutique", text: "à Fidjrossè, Cotonou" },
  { icon: Headset, title: "Service client", text: "à votre écoute sur WhatsApp" },
  { icon: Award, title: "Produits de qualité", text: "sélectionnés pour le confort des enfants" },
];
