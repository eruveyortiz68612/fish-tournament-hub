import { useEffect } from "react";
import { useAnunciosActivos, trackImpresion, useTrackClick } from "@/hooks/useAnunciosActivos";

export const SponsorStrip = () => {
  const { anuncios } = useAnunciosActivos("strip");
  const onClick = useTrackClick();

  useEffect(() => {
    anuncios.forEach((a) => void trackImpresion(a.id));
  }, [anuncios]);

  if (!anuncios.length) return null;

  // Duplicamos para loop infinito sin saltos
  const loop = [...anuncios, ...anuncios];

  return (
    <div className="border-t bg-muted/20 py-8">
      <div className="container">
        <p className="mb-5 text-center text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Patrocinadores
        </p>

        <div
          className="group relative overflow-hidden"
          style={{
            maskImage:
              "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
            WebkitMaskImage:
              "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
          }}
        >
          <div className="flex w-max animate-marquee gap-12 group-hover:[animation-play-state:paused] motion-reduce:animate-none motion-reduce:flex-wrap motion-reduce:justify-center">
            {loop.map((a, idx) => (
              <button
                key={`${a.id}-${idx}`}
                onClick={() => onClick(a.id, a.cta_url)}
                className="group/item flex shrink-0 items-center justify-center transition-transform hover:scale-110"
                title={a.titulo}
                aria-label={a.titulo}
              >
                {a.imagen_url ? (
                  <img
                    src={a.imagen_url}
                    alt={a.titulo}
                    className="h-20 w-auto max-w-[200px] object-contain opacity-90 transition-opacity group-hover/item:opacity-100 md:h-24"
                    loading="lazy"
                  />
                ) : (
                  <span className="text-lg font-semibold text-foreground/80 group-hover/item:text-foreground">
                    {a.titulo}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
