/** Silhouette d'une page de tableau de bord pendant le chargement des données. */
export function PageSkeleton({ tiles = 4, blocks = 2 }: { tiles?: number; blocks?: number }) {
  return (
    <div aria-busy="true" aria-label="Chargement" className="animate-pulse">
      <div className="mb-8 space-y-3">
        <div className="h-10 w-64 max-w-full rounded-2xl bg-ligne" />
        <div className="h-4 w-80 max-w-full rounded-full bg-ligne/70" />
      </div>
      {tiles > 0 && (
        <div className={`grid grid-cols-2 gap-3 ${tiles >= 5 ? "@min-[38rem]:grid-cols-3 @min-[58rem]:grid-cols-5" : "@min-[42rem]:grid-cols-4"}`}>
          {Array.from({ length: tiles }, (_, i) => (
            <div key={i} className="h-36 rounded-2xl bg-white ring-1 ring-ligne" />
          ))}
        </div>
      )}
      <div className="mt-5 grid grid-cols-1 gap-5 @min-[52rem]:grid-cols-3">
        {Array.from({ length: blocks }, (_, i) => (
          <div key={i} className={`h-64 rounded-2xl bg-white ring-1 ring-ligne ${i % 2 === 0 ? "@min-[52rem]:col-span-2" : ""}`} />
        ))}
      </div>
    </div>
  );
}
