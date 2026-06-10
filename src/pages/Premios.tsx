import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import { supabase } from "@/integrations/supabase/client";
import { Trophy } from "lucide-react";
import { Card } from "@/components/ui/card";

interface PremiosConfig {
  titulo: string;
  descripcion: string | null;
  imagen_url: string | null;
  activo: boolean;
}

const Premios = () => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PremiosConfig | null>(null);

  useEffect(() => {
    (async () => {
      const { data: rows } = await supabase
        .from("premios_config" as any)
        .select("titulo, descripcion, imagen_url, activo")
        .eq("activo", true)
        .limit(1);
      setData((rows?.[0] as any) ?? null);
      setLoading(false);
    })();
  }, []);

  return (
    <Layout>
      <div className="container py-8">
        <div className="mb-6 text-center">
          <h1 className="text-4xl font-bold flex items-center justify-center gap-3">
            <Trophy className="h-8 w-8 text-primary" />
            {data?.titulo ?? "Premios"}
          </h1>
          {data?.descripcion && (
            <p className="mt-2 text-muted-foreground">{data.descripcion}</p>
          )}
        </div>

        {loading ? (
          <p className="py-12 text-center text-muted-foreground">Cargando…</p>
        ) : data?.imagen_url ? (
          <div className="mx-auto max-w-3xl">
            <img
              src={data.imagen_url}
              alt={data.titulo}
              className="w-full rounded-lg border shadow-lg"
            />
          </div>
        ) : (
          <Card className="mx-auto max-w-xl p-8 text-center text-muted-foreground">
            Aún no se ha publicado la imagen de premios.
          </Card>
        )}
      </div>
    </Layout>
  );
};

export default Premios;
