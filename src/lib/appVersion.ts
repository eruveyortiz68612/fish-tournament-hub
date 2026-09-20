// Build-time version string injected by Vite (see vite.config.ts `define`)
// Falls back to "dev" if undefined (e.g. during tests).
declare const __APP_VERSION__: string;

export const APP_VERSION: string =
  typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev";

/**
 * Heurística para detectar errores típicos de un cliente con bundle viejo
 * (cache de PWA o WebView Capacitor) hablándole a un schema más nuevo.
 *
 * Solo cubre desincronización real de schema. Los rechazos de RLS NO cuentan:
 * son errores de permisos/estado de datos y mostrar "versión antigua" ahí
 * hacía que el usuario recargara y perdiera el formulario de inscripción.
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

/**
 * Detecta si el teléfono está corriendo una copia vieja de la app (cache de
 * PWA / service worker) comparando el bundle principal que declara el
 * `index.html` publicado contra el que realmente cargó esta pestaña.
 *
 * Devuelve `false` ante cualquier duda (sin señal, respuesta rara, etc.):
 * nunca debe bloquear a un usuario con versión correcta.
 */
export async function isStaleClientBuild(): Promise<boolean> {
  if (typeof window === "undefined" || !("fetch" in window)) return false;
  if (!navigator.onLine) return false;

  try {
    const res = await Promise.race([
      fetch(`/index.html?v=${Date.now()}`, { cache: "no-store" }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
    ]);
    if (!res || !("ok" in res) || !res.ok) return false;

    const html = await res.text();
    const remote = Array.from(
      html.matchAll(/<script[^>]+src=["']([^"']+)["']/g),
    )
      .map((m) => m[1])
      .filter((src) => src.includes("/assets/") || src.includes("main"));

    if (remote.length === 0) return false;

    const loaded = Array.from(document.querySelectorAll("script[src]")).map(
      (s) => (s as HTMLScriptElement).getAttribute("src") || "",
    );

    const normalize = (src: string) => src.split("?")[0].replace(/^\.?\//, "");
    const loadedSet = new Set(loaded.map(normalize));

    // Si ninguno de los bundles publicados está cargado en esta pestaña,
    // la app abierta corresponde a un build anterior.
    return !remote.some((src) => loadedSet.has(normalize(src)));
  } catch {
    return false;
  }
}

/** Ejecuta una promesa con límite de tiempo. Lanza `Error` al expirar. */
export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}
