// Build-time version string injected by Vite (see vite.config.ts `define`)
// Falls back to "dev" if undefined (e.g. during tests).
declare const __APP_VERSION__: string;

export const APP_VERSION: string =
  typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev";

/**
 * Heurística para detectar errores típicos de un cliente con bundle viejo
 * (cache de PWA o WebView Capacitor) hablándole a un schema más nuevo.
 *
 * Casos cubiertos:
 *  - PostgREST schema cache desincronizado (PGRST204).
 *  - Columna inexistente porque el cliente envía campos viejos.
 *  - RLS rechaza inserts/updates sobre tablas críticas porque la lógica
 *    vieja arma payloads incompatibles con las policies actuales.
 */
export function isStaleVersionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string; details?: string; hint?: string };
  const code = err.code || "";
  const msg = (err.message || "").toLowerCase();
  const details = (err.details || "").toLowerCase();
  const hint = (err.hint || "").toLowerCase();
  const blob = `${msg} ${details} ${hint}`;

  // Schema cache desincronizado
  if (code === "PGRST204") return true;
  if (blob.includes("could not find") && blob.includes("column")) return true;
  if (blob.includes("column") && blob.includes("does not exist")) return true;
  if (blob.includes("schema cache")) return true;

  // RLS rechazando un payload que ya no encaja con las policies vigentes,
  // específicamente sobre las tablas que cambiaron recientemente.
  if (
    blob.includes("row-level security") ||
    blob.includes("violates row-level security policy")
  ) {
    if (
      blob.includes("inscripciones") ||
      blob.includes("participantes") ||
      blob.includes("equipos") ||
      blob.includes("inscripcion_pollas")
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Limpia caches y service workers, luego recarga la página.
 * Úsalo desde el botón "Recargar ahora" de los toasts/banners de versión.
 */
export async function forceReloadAndClearCaches(): Promise<void> {
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore
  }
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // ignore
  }
  window.location.reload();
}
