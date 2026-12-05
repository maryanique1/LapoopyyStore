import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { siteUrl } from "@/lib/env";
import "./globals.css";

// Fredoka : lettres rondes, proches de l'enseigne de la boutique.
const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Lapoopyy Store · Prêt-à-porter enfants de 0 à 12 ans",
    template: "%s · Lapoopyy Store",
  },
  description:
    "Entrez dans la boutique Lapoopyy : vêtements pour enfants de 0 à 12 ans, pièces importées souvent uniques, paiement par mobile money.",
  openGraph: { locale: "fr_FR", siteName: "Lapoopyy Store", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#0f2350",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${fredoka.variable} ${nunito.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
