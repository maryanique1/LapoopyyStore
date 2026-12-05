import { LapoopyyWordmark } from "@/components/lapoopyy-wordmark";

export function SiteFooter() {
  return (
    <footer className="border-t border-ligne bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-gris sm:flex-row sm:items-center sm:justify-between">
        <p>
          <LapoopyyWordmark className="text-lg" /> <span className="font-bold text-encre">Store</span> · Prêt-à-porter
          enfants de 0 à 12 ans, au Bénin
        </p>
        <p>Paiement par mobile money · Retrait en boutique ou livraison par coursier</p>
      </div>
    </footer>
  );
}
