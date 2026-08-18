import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Clock, AlertTriangle, Flag } from "lucide-react";

interface Torneo {
  id: string;
  modalidad?: string | null;
  fecha_inicio?: string | null; // YYYY-MM-DD
  fecha_fin?: string | null;    // YYYY-MM-DD
  finalizado?: boolean | null;
  cerrado_capturas?: boolean | null;
  nombre?: string | null;
}

interface Props {
  torneo: Torneo | null | undefined;
}

// Horarios por modalidad (hora local Veracruz, UTC-6).
// SÁBALO 2026: inicio 6:00 am ambos días. Cierre báscula: día 1 = 7pm, día 2 = 6pm.
// MARLÍN 2026 (3 días): inicio torneo 6:00 am del día 1. Báscula: día 1 abre 12pm
// y cierra 9pm, día 2 abre 8am y cierra 9pm, día 3 abre 8am y cierra 6pm.
// La pesca es continua; los horarios corresponden a la báscula.
type DiaHorario = { aperturaHour: number; cierreHour: number };
type ModalidadHorario = {
  inicioTorneoHour: number;
  dias: number; // número de días del torneo
  horarios: DiaHorario[];
  notaPescaContinua?: boolean;
};

const HORARIOS: Record<string, ModalidadHorario> = {
  SABALO: {
    inicioTorneoHour: 6,
    dias: 2,
    horarios: [
      { aperturaHour: 6, cierreHour: 19 },
      { aperturaHour: 6, cierreHour: 18 },
    ],
  },
  MARLIN: {
    inicioTorneoHour: 6,
    dias: 3,
    horarios: [
      { aperturaHour: 12, cierreHour: 21 },
      { aperturaHour: 8, cierreHour: 21 },
      { aperturaHour: 8, cierreHour: 18 },
    ],
    notaPescaContinua: true,
  },
};

const VERACRUZ_OFFSET_HOURS = -6;

const buildLocalDeadline = (fechaStr: string, hourLocal: number): Date => {
  const [y, m, d] = fechaStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hourLocal - VERACRUZ_OFFSET_HOURS, 0, 0));
};

const addDaysYmd = (fechaStr: string, days: number): string => {
  const [y, m, d] = fechaStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
};


const pad = (n: number) => n.toString().padStart(2, "0");

const formatTimeLabel = (date: Date) =>
  date.toLocaleTimeString("es-MX", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/Mexico_City",
  });

const formatDateLabel = (date: Date) =>
  date.toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Mexico_City",
  });

export const CierreBasculaCountdown = ({ torneo }: Props) => {
  const [now, setNow] = useState<Date>(new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!torneo) return null;
  if (torneo.finalizado || torneo.cerrado_capturas) return null;

  const modalidad = (torneo.modalidad || "").toUpperCase();
  const config = HORARIOS[modalidad];
  if (!config) return null;
  if (!torneo.fecha_inicio || !torneo.fecha_fin) return null;

  // Fechas de cada día del torneo
  const fechasDias: string[] = Array.from({ length: config.dias }, (_, i) =>
    i === config.dias - 1 ? torneo.fecha_fin! : addDaysYmd(torneo.fecha_inicio!, i)
  );

  type Hito = { at: Date; title: string; isCierre: boolean; badge: string | null };
  const hitos: Hito[] = [
    {
      at: buildLocalDeadline(fechasDias[0], config.inicioTorneoHour),
      title: "Inicio del torneo · Día 1",
      isCierre: false,
      badge: null,
    },
  ];

  fechasDias.forEach((fecha, i) => {
    const h = config.horarios[i];
    if (!h) return;
    const apertura = buildLocalDeadline(fecha, h.aperturaHour);
    const cierre = buildLocalDeadline(fecha, h.cierreHour);
    hitos.push({
      at: apertura,
      title: `Apertura de báscula · Día ${i + 1}`,
      isCierre: false,
      badge: i > 0 ? `Báscula cerrada · Día ${i}` : null,
    });
    hitos.push({
      at: cierre,
      title: `Cierre de báscula · Día ${i + 1}`,
      isCierre: true,
      badge: null,
    });
  });

  const proximo = hitos.find((h) => now < h.at) || null;

  const target: Date | null = proximo?.at ?? null;
  const title = proximo?.title ?? "";
  const isCierre = proximo?.isCierre ?? false;
  const infoBadge = proximo?.badge ?? null;


  if (!target) {
    return (
      <Card className="mb-6 p-6 bg-muted/40 border-muted">
        <div className="flex items-center gap-3 justify-center text-muted-foreground">
          <Clock className="h-5 w-5" />
          <span className="text-base font-medium">Báscula cerrada</span>
        </div>
      </Card>
    );
  }

  const diffMs = target.getTime() - now.getTime();
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const lastHour = isCierre && diffMs <= 30 * 60 * 1000;
  const accent = lastHour
    ? "text-destructive"
    : isCierre
      ? "text-primary"
      : "text-accent-foreground";

  // Formato adaptativo: 3 bloques
  const useDays = totalSeconds >= 86400;
  const blocks = useDays
    ? [
        { value: days, label: days === 1 ? "día" : "días" },
        { value: hours, label: "hrs" },
        { value: minutes, label: "min" },
      ]
    : [
        { value: hours, label: "hrs" },
        { value: minutes, label: "min" },
        { value: seconds, label: "seg" },
      ];

  return (
    <Card
      className={`mb-6 p-5 md:p-6 border-2 ${
        lastHour
          ? "border-destructive/50 bg-destructive/5"
          : isCierre
            ? "border-primary/30 bg-primary/5"
            : "border-accent/40 bg-accent/5"
      }`}
    >
      <div className="flex flex-col items-center text-center gap-3">
        {infoBadge && (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-muted text-muted-foreground text-xs font-medium uppercase tracking-wider">
            <Flag className="h-3 w-3" />
            {infoBadge}
          </div>
        )}

        <div className={`flex items-center gap-2 text-sm md:text-base font-semibold uppercase tracking-wider ${isCierre ? "text-muted-foreground" : "text-muted-foreground"}`}>
          {lastHour ? (
            <AlertTriangle className={`h-4 w-4 ${accent}`} />
          ) : (
            <Clock className={`h-4 w-4 ${accent}`} />
          )}
          <span>{title}</span>
        </div>

        <div className="flex items-end justify-center gap-3 md:gap-6 font-mono">
          {blocks.map((u, idx, arr) => (
            <div key={u.label} className="flex items-end gap-3 md:gap-6">
              <div className="flex flex-col items-center">
                <span className={`text-5xl md:text-7xl font-bold leading-none tabular-nums ${accent}`}>
                  {pad(u.value)}
                </span>
                <span className="mt-2 text-[10px] md:text-xs uppercase tracking-widest text-muted-foreground">
                  {u.label}
                </span>
              </div>
              {idx < arr.length - 1 && (
                <span className={`text-4xl md:text-6xl font-bold leading-none -translate-y-3 ${accent}`}>
                  :
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="text-xs md:text-sm text-muted-foreground">
          <span className="capitalize">{formatDateLabel(target)}</span> · {formatTimeLabel(target)} (hora Veracruz)
        </div>

        {config.notaPescaContinua && (
          <div className="text-[11px] md:text-xs text-muted-foreground max-w-md">
            La pesca es continua desde el inicio del torneo hasta el último cierre de báscula; los horarios mostrados corresponden a la báscula.
          </div>
        )}


        {lastHour && (
          <div className="text-xs md:text-sm font-semibold text-destructive">
            ¡Última hora para registrar capturas!
          </div>
        )}
      </div>
    </Card>
  );
};

export default CierreBasculaCountdown;
