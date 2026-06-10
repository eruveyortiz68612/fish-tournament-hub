import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trophy, Fish, Clock } from "lucide-react";
import { TeamAvatar } from "@/components/leaderboard/TeamAvatar";

interface Props {
  torneoId: string;
  fechaInicio: string; // YYYY-MM-DD
  fechaFin: string;    // YYYY-MM-DD
}

type CapturaRow = {
  id: string;
  tipo: string;
  hora_captura: string | null;
  created_at: string;
  equipo: { id: string; nombre: string; logo_url: string | null } | null;
};

type DiaInfo = {
  fecha: string;       // YYYY-MM-DD (local MX)
  label: string;       // "Día N — DD/MM"
  ganador: CapturaRow | null;
};

const TZ = "America/Mexico_City";

function ymdInTZ(d: Date): string {
  // Returns YYYY-MM-DD in the given timezone
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find(p => p.type === "year")!.value;
  const m = parts.find(p => p.type === "month")!.value;
  const day = parts.find(p => p.type === "day")!.value;
  return `${y}-${m}-${day}`;
}

function enumerarDias(fechaInicio: string, fechaFin: string): string[] {
  // Iterar inclusivo desde fechaInicio hasta fechaFin (strings YYYY-MM-DD)
  const out: string[] = [];
  // Parse as local-noon UTC to avoid TZ shifts
  const start = new Date(`${fechaInicio}T12:00:00Z`);
  const end = new Date(`${fechaFin}T12:00:00Z`);
  const cur = new Date(start);
  while (cur <= end) {
    const y = cur.getUTCFullYear();
    const m = String(cur.getUTCMonth() + 1).padStart(2, "0");
    const d = String(cur.getUTCDate()).padStart(2, "0");
    out.push(`${y}-${m}-${d}`);
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

function formatDM(ymd: string): string {
  const [, m, d] = ymd.split("-");
  return `${d}/${m}`;
}

function formatHora(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("es-MX", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PrimerSabaloPanel({ torneoId, fechaInicio, fechaFin }: Props) {
  const [dias, setDias] = useState<DiaInfo[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    const fechas = enumerarDias(fechaInicio, fechaFin);

    const { data } = await supabase
      .from("capturas")
      .select(`
        id, tipo, hora_captura, created_at,
        equipo:equipos!equipo_id ( id, nombre, logo_url )
      `)
      .eq("torneo_id", torneoId)
      .eq("estado", "PUBLICADO")
      .order("hora_captura", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true });

    const rows = (data as any as CapturaRow[]) || [];

    const ganadoresPorDia = new Map<string, CapturaRow>();
    for (const r of rows) {
      const ts = r.hora_captura || r.created_at;
      if (!ts) continue;
      const ymd = ymdInTZ(new Date(ts));
      if (!ganadoresPorDia.has(ymd)) {
        ganadoresPorDia.set(ymd, r);
      }
    }

    setDias(
      fechas.map((fecha, i) => ({
        fecha,
        label: `Día ${i + 1} — ${formatDM(fecha)}`,
        ganador: ganadoresPorDia.get(fecha) || null,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    if (!torneoId) return;
    fetchData();
  }, [torneoId, fechaInicio, fechaFin]);

  useEffect(() => {
    if (!torneoId) return;
    const ch = supabase
      .channel(`primer-sabalo-${torneoId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "capturas", filter: `torneo_id=eq.${torneoId}` },
        () => fetchData()
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [torneoId]);

  return (
    <Card className="mb-6 border-amber-400/40 bg-gradient-to-br from-amber-500/5 to-transparent">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Trophy className="h-5 w-5 text-amber-500" />
          Ganadores Primer Sábalo del Día
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-4">Cargando…</p>
        ) : (
          <div className={`grid gap-3 ${dias.length > 1 ? "md:grid-cols-2" : "grid-cols-1"}`}>
            {dias.map((d) => (
              <div
                key={d.fecha}
                className="rounded-lg border bg-card p-4 flex items-center gap-3"
              >
                <div className="shrink-0">
                  {d.ganador?.equipo ? (
                    <TeamAvatar
                      logoUrl={d.ganador.equipo.logo_url}
                      teamName={d.ganador.equipo.nombre}
                      size="md"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                      <Fish className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-xs">{d.label}</Badge>
                    {d.ganador && (
                      <Badge className="bg-amber-500 text-white text-xs gap-1">
                        <Trophy className="h-3 w-3" />Primer Sábalo
                      </Badge>
                    )}
                  </div>
                  {d.ganador ? (
                    <>
                      <p className="font-semibold truncate">{d.ganador.equipo?.nombre || "—"}</p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatHora(d.ganador.hora_captura || d.ganador.created_at)}
                        </span>
                        <Badge variant="secondary" className="text-[10px] py-0">
                          {d.ganador.tipo}
                        </Badge>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">
                      Aún sin primer sábalo
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default PrimerSabaloPanel;
