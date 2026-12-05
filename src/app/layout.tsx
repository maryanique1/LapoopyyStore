import type { Metadata, Viewport } from "next";
import { Fraunces, Nunito } from "next/font/google";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { siteUrl } from "@/lib/env";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["600", "800", "900"],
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
  themeColor: "#fffcf6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${fraunces.variable} ${nunito.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
