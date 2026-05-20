import Layout from "@/components/Layout";
import { useAnunciosActivos, trackImpresion, useTrackClick, type Anuncio, type NivelPatrocinio } from "@/hooks/useAnunciosActivos";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Crown, Award, Medal, Sparkles, ExternalLink } from "lucide-react";
import { useEffect } from "react";

const NIVELES: { key: NivelPatrocinio; label: string; icon: any; size: string }[] = [
  { key: "diamante", label: "Diamante", icon: Crown, size: "h-32" },
  { key: "oro", label: "Oro", icon: Sparkles, size: "h-24" },
  { key: "plata", label: "Plata", icon: Award, size: "h-20" },
  { key: "bronce", label: "Bronce", icon: Medal, size: "h-16" },
];

const Patrocinadores = () => {
  const { anuncios } = useAnunciosActivos("pantalla");
  const onClick = useTrackClick();

  useEffect(() => {
    anuncios.forEach((a) => void trackImpresion(a.id));
  }, [anuncios]);

  const logos = anuncios.filter((a) => a.tipo === "logo");
  const promos = anuncios.filter((a) => a.tipo === "promo" || a.tipo === "anuncio");

  const porNivel = (n: NivelPatrocinio) =>
    logos.filter((a) => a.nivel_patrocinio === n);

  return (
    <Layout>
      <div className="container py-10">
        <header className="mb-10 text-center">
          <h1 className="text-4xl font-bold">Nuestros Patrocinadores</h1>
          <p className="mt-2 text-muted-foreground">
            Gracias a quienes hacen posible el torneo.
          </p>
        </header>

        <div className="space-y-10">
          {NIVELES.map(({ key, label, icon: Icon, size }) => {
            const list = porNivel(key);
            if (!list.length) return null;
            return (
              <section key={key}>
                <div className="mb-4 flex items-center justify-center gap-2">
                  <Icon className="h-5 w-5 text-primary" />
                  <h2 className="text-xl font-semibold uppercase tracking-wider">{label}</h2>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-6">
                  {list.map((a) => (
                    <SponsorCard key={a.id} a={a} sizeClass={size} onClick={() => onClick(a.id, a.cta_url)} />
                  ))}
                </div>
              </section>
            );
          })}

          {logos.filter((a) => !a.nivel_patrocinio).length > 0 && (
            <section>
              <h2 className="mb-4 text-center text-xl font-semibold">Patrocinadores</h2>
              <div className="flex flex-wrap items-center justify-center gap-6">
                {logos.filter((a) => !a.nivel_patrocinio).map((a) => (
                  <SponsorCard key={a.id} a={a} sizeClass="h-20" onClick={() => onClick(a.id, a.cta_url)} />
                ))}
              </div>
            </section>
          )}

          {promos.length > 0 && (
            <section>
              <h2 className="mb-4 text-center text-2xl font-bold">Promociones y anuncios</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {promos.map((a) => (
                  <Card key={a.id} className="overflow-hidden">
                    {a.imagen_url && (
                      <img src={a.imagen_url} alt={a.titulo} className="h-48 w-full object-cover" />
                    )}
                    <div className="space-y-2 p-4">
                      <h3 className="text-lg font-semibold">{a.titulo}</h3>
                      {a.descripcion && <p className="text-sm text-muted-foreground">{a.descripcion}</p>}
                      {a.cta_texto && a.cta_url && (
                        <Button size="sm" onClick={() => onClick(a.id, a.cta_url)}>
                          {a.cta_texto}
                          <ExternalLink className="ml-2 h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {!anuncios.length && (
            <p className="py-16 text-center text-muted-foreground">
              Aún no hay patrocinadores publicados.
            </p>
          )}
        </div>
      </div>
    </Layout>
  );
};

const SponsorCard = ({ a, sizeClass, onClick }: { a: Anuncio; sizeClass: string; onClick: () => void }) => (
  <button
    onClick={onClick}
    className="group flex flex-col items-center gap-2 rounded-lg border bg-card p-4 transition-all hover:border-primary hover:shadow-md"
  >
    {a.imagen_url ? (
      <img
        src={a.imagen_url}
        alt={a.titulo}
        className={`${sizeClass} w-auto max-w-[200px] object-contain`}
      />
    ) : (
      <div className={`${sizeClass} flex items-center justify-center text-lg font-semibold`}>
        {a.titulo}
      </div>
    )}
    <span className="text-xs text-muted-foreground group-hover:text-foreground">{a.titulo}</span>
  </button>
);

export default Patrocinadores;
