import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CapturaMediaGallery } from "@/components/captura/CapturaMediaGallery";

interface CapturaPendiente {
  id: string;
  especie: string;
  tipo: string;
  created_at: string;
  hora_captura: string | null;
  media_url: string | null;
  captura_media: Array<{ id: string }> | null;
}

export function CapturasSinVideo({ equipoId, autoOpenId }: { equipoId: string; autoOpenId?: string | null }) {
  const [capturas, setCapturas] = useState<CapturaPendiente[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("capturas")
      .select("id, especie, tipo, created_at, hora_captura, media_url, captura_media(id)")
      .eq("equipo_id", equipoId)
      .gte("created_at", since)
      .order("created_at", { ascending: false });

    if (!error) {
      setCapturas(
        ((data || []) as CapturaPendiente[]).filter(
          captura => !captura.media_url && (!captura.captura_media || captura.captura_media.length === 0)
        )
      );
    }
    setLoading(false);
  }, [equipoId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!autoOpenId || loading) return;
    document.getElementById(`captura-sin-video-${autoOpenId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [autoOpenId, loading]);

  if (loading) {
    return (
      <Card>
        <CardContent className="py-6 flex items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (capturas.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          Videos pendientes
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {capturas.map(captura => (
          <section id={`captura-sin-video-${captura.id}`} key={captura.id} className="space-y-3 border-b pb-6 last:border-b-0 last:pb-0">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium">{captura.especie} · {captura.tipo === "LIBERACION" ? "Liberación" : "Pesaje"}</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(captura.hora_captura || captura.created_at).toLocaleString("es-MX", {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
              <span className="flex items-center gap-1 text-sm font-medium text-destructive">
                <Upload className="h-4 w-4" />
                Falta video
              </span>
            </div>
            <CapturaMediaGallery
              capturaId={captura.id}
              primaryMediaUrl={captura.media_url}
              capturaCreatedAt={captura.created_at}
              allowUpload
            />
          </section>
        ))}
      </CardContent>
    </Card>
  );
}