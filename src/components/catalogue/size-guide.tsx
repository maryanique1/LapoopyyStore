import { ChevronDown, Ruler } from "lucide-react";
import { LETTER_GUIDE, SIZE_ROWS } from "@/lib/size-guide";

const th = "px-3 py-2 text-left font-bold text-marine";
const td = "px-3 py-1.5 text-encre";

/**
 * Guide des tailles, replié sous le choix de la taille : bébés (taille en cm ↔ âge), enfants (lettres ↔ cm ↔ âge).
 */
export function SizeGuide({ bebe }: { bebe: boolean }) {
  const babyRows = SIZE_ROWS.filter((r) => r.cm <= 92);
  return (
    <details className="group mt-4 rounded-2xl bg-white ring-1 ring-ligne">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-bold text-marine [&::-webkit-details-marker]:hidden">
        <Ruler className="size-4.5 text-ciel-fonce" aria-hidden />
        Guide des tailles
        <ChevronDown className="ml-auto size-4 transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="px-4 pb-4">
        <p className="text-sm text-gris">
          La taille en chiffres est la stature de l&apos;enfant, en centimètres. Chaque marque taille un peu différemment : en cas de doute,
          regardez les mesures de l&apos;exemplaire ou demandez-nous.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-72 overflow-hidden rounded-xl text-sm">
            <thead className="bg-jaune-pale">
              <tr>
                {bebe ? (
                  <>
                    <th className={th}>Taille</th>
                    <th className={th}>Âge</th>
                  </>
                ) : (
                  <>
                    <th className={th}>Lettres</th>
                    <th className={th}>Chiffres (cm)</th>
                    <th className={th}>Âge</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-ligne">
              {bebe
                ? babyRows.map((r) => (
                    <tr key={r.cm}>
                      <td className={`${td} font-bold`}>{r.cm}</td>
                      <td className={td}>{r.age}</td>
                    </tr>
                  ))
                : LETTER_GUIDE.map((g) => (
                    <tr key={g.letter}>
                      <td className={`${td} font-bold`}>{g.letter}</td>
                      <td className={td}>{g.cm}</td>
                      <td className={td}>{g.age}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}
