import { useEffect, useRef } from "react";
import { trackTiming } from "@/lib/telemetry";

/**
 * Mide cuánto tarda una pantalla en quedar lista.
 * Se reporta una sola vez, cuando `listo` pasa a verdadero.
 */
export function usePageTiming(nombrePantalla: string, listo = true) {
  const inicio = useRef<number>(performance.now());
  const reportado = useRef(false);

  useEffect(() => {
    if (!listo || reportado.current) return;
    reportado.current = true;
    trackTiming(nombrePantalla, performance.now() - inicio.current);
  }, [nombrePantalla, listo]);
}
