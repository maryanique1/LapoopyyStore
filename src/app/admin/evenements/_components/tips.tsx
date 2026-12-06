import { Card } from "@/components/dashboard/ui";
import { LIVE_AFTER_HOURS } from "@/lib/banners";

/** Encadré « Bon à savoir » des pages d'un événement. */
export function Tips() {
  return (
    <Card title="Bon à savoir">
      <ul className="space-y-3 text-sm text-gris">
        <li>
          <b className="text-encre">Un live</b> : la bannière annonce « À venir » avec le jour et l&apos;heure, passe toute seule à
          « En direct » au début, puis à « Terminé » à la fin. Elle reste {LIVE_AFTER_HOURS} h de plus, sauf date de retrait choisie.
        </li>
        <li>
          <b className="text-encre">Programmation</b> : la bannière paraît à la date « Afficher à partir du » et disparaît à la date
          « Retirer le ». Rien à faire le jour venu.
        </li>
        <li>
          <b className="text-encre">Plusieurs événements</b> en même temps : les bannières défilent, la priorité la plus haute
          d&apos;abord. Un live en direct passe devant les autres de même priorité.
        </li>
        <li>
          <b className="text-encre">Clics</b> : chaque clic sur le bouton de la bannière est compté (une fois par téléphone et par
          jour), pour savoir ce qui intéresse les clients.
        </li>
        <li>
          <b className="text-encre">Désactiver</b> retire la bannière tout de suite, sans perdre l&apos;événement. Seul le super
          admin peut supprimer.
        </li>
      </ul>
    </Card>
  );
}
