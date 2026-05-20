import { useEffect, useState } from "react";
import { useAnunciosActivos, trackImpresion, useTrackClick } from "@/hooks/useAnunciosActivos";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const HomeBannerCarousel = () => {
  const { anuncios } = useAnunciosActivos("home");
  const [index, setIndex] = useState(0);
  const onClick = useTrackClick();

  useEffect(() => {
    anuncios.forEach((a) => void trackImpresion(a.id));
  }, [anuncios]);

  useEffect(() => {
    if (anuncios.length <= 1) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % anuncios.length), 5000);
    return () => clearInterval(id);
  }, [anuncios.length]);

  if (!anuncios.length) return null;
  const a = anuncios[index];

  return (
    <div className="relative w-full overflow-hidden rounded-xl border bg-card shadow-sm">
      <div
        className="relative aspect-[16/6] w-full cursor-pointer"
        onClick={() => onClick(a.id, a.cta_url)}
      >
        {a.imagen_url ? (
          <img src={a.imagen_url} alt={a.titulo} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-r from-primary/30 to-accent/30" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/40 to-transparent" />
        <div className="relative z-10 flex h-full max-w-2xl flex-col justify-center gap-2 p-6 md:p-10">
          <h3 className="text-2xl font-bold md:text-4xl">{a.titulo}</h3>
          {a.descripcion && <p className="text-sm text-muted-foreground md:text-base">{a.descripcion}</p>}
          {a.cta_texto && a.cta_url && (
            <div>
              <Button size="sm" className="mt-2">{a.cta_texto}</Button>
            </div>
          )}
        </div>
      </div>

      {anuncios.length > 1 && (
        <>
          <button
            aria-label="Anterior"
            onClick={(e) => { e.stopPropagation(); setIndex((i) => (i - 1 + anuncios.length) % anuncios.length); }}
            className="absolute left-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-background/80 p-1.5 hover:bg-background"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            aria-label="Siguiente"
            onClick={(e) => { e.stopPropagation(); setIndex((i) => (i + 1) % anuncios.length); }}
            className="absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-background/80 p-1.5 hover:bg-background"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-2 left-1/2 z-20 flex -translate-x-1/2 gap-1">
            {anuncios.map((_, i) => (
              <button
                key={i}
                onClick={(e) => { e.stopPropagation(); setIndex(i); }}
                className={`h-1.5 rounded-full transition-all ${i === index ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/40"}`}
                aria-label={`Ir a slide ${i + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};
