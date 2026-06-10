import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Clock, AlertTriangle } from "lucide-react";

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

// Horarios de cierre de báscula por modalidad (hora local Veracruz, UTC-6).
// Para SÁBALO 2026: día 1 = 7:00pm, día 2 = 6:00pm (cierre embarcación juez).
const HORARIOS: Record<string, { dia1Hour: number; dia2Hour: number }> = {
  SABALO: { dia1Hour: 19, dia2Hour: 18 },
};

const VERACRUZ_OFFSET_HOURS = -6; // CST sin horario de verano

// Construye un Date UTC equivalente a "YYYY-MM-DD HH:00" hora Veracruz.
const buildLocalDeadline = (fechaStr: string, hourLocal: number): Date => {
  // Hora UTC = hora local - offset (offset es negativo -6 → +6)
  const [y, m, d] = fechaStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hourLocal - VERACRUZ_OFFSET_HOURS, 0, 0));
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

  const cierreDia1 = buildLocalDeadline(torneo.fecha_inicio, config.dia1Hour);
  const cierreDia2 = buildLocalDeadline(torneo.fecha_fin, config.dia2Hour);

  let target: Date | null = null;
  let diaLabel = "";
  if (now < cierreDia1) {
    target = cierreDia1;
    diaLabel = "Día 1";
  } else if (now < cierreDia2) {
    target = cierreDia2;
    diaLabel = "Día 2";
  }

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

  const lastHour = diffMs <= 30 * 60 * 1000; // ≤ 30 min
  const accent = lastHour ? "text-destructive" : "text-primary";

  const units: Array<{ value: number; label: string; show: boolean }> = [
    { value: days, label: days === 1 ? "día" : "días", show: days > 0 },
    { value: hours, label: "hrs", show: true },
    { value: minutes, label: "min", show: true },
    { value: seconds, label: "seg", show: true },
  ];

  return (
    <Card
      className={`mb-6 p-5 md:p-6 border-2 ${
        lastHour ? "border-destructive/50 bg-destructive/5" : "border-primary/30 bg-primary/5"
      }`}
    >
      <div className="flex flex-col items-center text-center gap-3">
        <div className="flex items-center gap-2 text-sm md:text-base font-semibold uppercase tracking-wider text-muted-foreground">
          {lastHour ? (
            <AlertTriangle className={`h-4 w-4 ${accent}`} />
          ) : (
            <Clock className={`h-4 w-4 ${accent}`} />
          )}
          <span>Cierre de báscula · {diaLabel}</span>
        </div>

        <div className="flex items-end justify-center gap-3 md:gap-6 font-mono">
          {units.filter(u => u.show).map((u, idx, arr) => (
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
