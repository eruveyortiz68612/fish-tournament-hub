import { useEffect, useState } from "react";
import { useAnunciosActivos, trackImpresion, useTrackClick } from "@/hooks/useAnunciosActivos";

export const LeaderboardBanner = () => {
  const { anuncios } = useAnunciosActivos("leaderboard");
  const [index, setIndex] = useState(0);
  const onClick = useTrackClick();

  useEffect(() => {
    anuncios.forEach((a) => void trackImpresion(a.id));
  }, [anuncios]);

  useEffect(() => {
    if (anuncios.length <= 1) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % anuncios.length), 6000);
    return () => clearInterval(id);
  }, [anuncios.length]);

  if (!anuncios.length) return null;
  const a = anuncios[index];

  return (
    <button
      onClick={() => onClick(a.id, a.cta_url)}
      className="relative block w-full overflow-hidden rounded-lg border bg-card text-left transition-shadow hover:shadow-md"
    >
      <div className="flex items-center gap-4 p-3">
        {a.imagen_url && (
          <img src={a.imagen_url} alt={a.titulo} className="h-14 w-24 flex-shrink-0 rounded object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{a.titulo}</p>
          {a.descripcion && <p className="truncate text-xs text-muted-foreground">{a.descripcion}</p>}
        </div>
        {a.cta_texto && (
          <span className="hidden flex-shrink-0 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground sm:inline-block">
            {a.cta_texto}
          </span>
        )}
      </div>
    </button>
  );
};
