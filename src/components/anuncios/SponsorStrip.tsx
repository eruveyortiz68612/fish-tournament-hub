import { useEffect } from "react";
import { useAnunciosActivos, trackImpresion, useTrackClick } from "@/hooks/useAnunciosActivos";

export const SponsorStrip = () => {
  const { anuncios } = useAnunciosActivos("strip");
  const onClick = useTrackClick();

  useEffect(() => {
    anuncios.forEach((a) => void trackImpresion(a.id));
  }, [anuncios]);

  if (!anuncios.length) return null;

  return (
    <div className="border-t bg-muted/20 py-4">
      <div className="container">
        <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Patrocinadores
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
          {anuncios.map((a) => (
            <button
              key={a.id}
              onClick={() => onClick(a.id, a.cta_url)}
              className="group transition-opacity"
              title={a.titulo}
            >
              {a.imagen_url ? (
                <img
                  src={a.imagen_url}
                  alt={a.titulo}
                  className="h-12 w-auto max-w-[140px] object-contain opacity-60 grayscale transition-all group-hover:opacity-100 group-hover:grayscale-0"
                />
              ) : (
                <span className="text-sm font-medium text-muted-foreground group-hover:text-foreground">{a.titulo}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
