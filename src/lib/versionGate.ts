/**
 * Detección y aplicación de nuevas versiones de la app en toda la aplicación.
 *
 * - Compara el build id cargado en esta pestaña contra el que sirve /index.html.
 * - En rutas NO críticas aplica la actualización de inmediato (reset + reload).
 * - En rutas críticas marca el estado `stale` para que la UI muestre un aviso
 *   que no se puede cerrar, y aplica la actualización al salir de esa ruta.
 */

import { useEffect, useState } from "react";
import { isOnCriticalRoute } from "./safeAutoUpdate";

let stale = false;
let applying = false;
const subscribers = new Set<(v: boolean) => void>();

function setStale(v: boolean) {
  if (stale === v) return;
  stale = v;
  subscribers.forEach((fn) => {
    try {
      fn(v);
    } catch {
      /* ignore */
    }
  });
}

export function isStaleBuild(): boolean {
  return stale;
}

export function subscribeStaleBuild(fn: (v: boolean) => void): () => void {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function useStaleBuild(): boolean {
  const [value, setValue] = useState(stale);
  useEffect(() => subscribeStaleBuild(setValue), []);
  return value;
}

export function getCurrentBuildId(): string | null {
  try {
    const scripts = document.getElementsByTagName("script");
    for (let i = 0; i < scripts.length; i++) {
      const src = scripts[i].getAttribute("src") || "";
      const m = src.match(/\/assets\/index-([^./]+)\.js/);
      if (m) return m[1];
    }
  } catch {
    /* ignore */
  }
  return null;
}

async function fetchServerBuildId(): Promise<string | null> {
  try {
    const res = await fetch(`/index.html?_v=${Date.now()}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!res.ok) return null;
    const html = await res.text();
    const m = html.match(/\/assets\/index-([^./"']+)\.js/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

/**
 * Retira únicamente el app-shell anterior y recarga desde la red. Conserva
 * sesión, IndexedDB, colas de subida y el worker separado de notificaciones.
 */
export async function applyUpdate(): Promise<void> {
  if (applying) return;
  applying = true;
  try {
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      const appRegistrations = registrations.filter((registration) => {
        const scriptURL =
          registration.active?.scriptURL ||
          registration.waiting?.scriptURL ||
          registration.installing?.scriptURL ||
          "";
        return scriptURL.endsWith("/sw.js");
      });
      await Promise.allSettled(appRegistrations.map((registration) => registration.unregister()));
    }

    if ("caches" in window) {
      const cacheNames = await caches.keys();
      const appCacheNames = cacheNames.filter((name) =>
        /(^|-)precache-v\d+-|(^|-)runtime-|(^|-)googleAnalytics-/.test(name),
      );
      await Promise.allSettled(appCacheNames.map((name) => caches.delete(name)));
    }
  } finally {
    const url = new URL(window.location.href);
    url.searchParams.set("updated", Date.now().toString());
    window.location.replace(url.toString());
  }
}

/**
 * Revisa si el servidor sirve un build distinto al cargado.
 * Devuelve true si hay versión nueva.
 */
export async function checkForNewVersion(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!navigator.onLine) return false;

  const current = getCurrentBuildId();
  if (!current) return false; // dev mode

  const server = await fetchServerBuildId();
  if (!server || server === current) return false;

  setStale(true);
  void import("./telemetry").then(({ trackEvent }) =>
    trackEvent("version_desactualizada", {
      nivel: "warn",
      detalle: { build_local: current, build_servidor: server, ruta_critica: isOnCriticalRoute() },
    }),
  );

  if (!isOnCriticalRoute()) {
    void applyUpdate();
  } else {
    window.dispatchEvent(new CustomEvent("pwa-update-available"));
  }
  return true;
}

const CHECK_INTERVAL_MS = 2 * 60 * 1000;
let watching = false;

/**
 * Arranca la vigilancia de versión: al cargar, al volver a la app y cada 2 min.
 * Si ya se detectó versión nueva y el usuario sale de la ruta crítica,
 * la actualización se aplica sola.
 */
export function startVersionWatch(): void {
  if (watching || typeof window === "undefined") return;
  watching = true;

  const run = () => {
    if (stale) {
      if (!isOnCriticalRoute()) void applyUpdate();
      return;
    }
    void checkForNewVersion();
  };

  setInterval(run, CHECK_INTERVAL_MS);
  window.addEventListener("focus", run);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") run();
  });
  setTimeout(run, 5_000);
}

/**
 * Llamar en cada cambio de ruta: si hay versión nueva pendiente y la ruta
 * actual ya no es crítica, actualiza.
 */
export function applyPendingUpdateIfSafe(): void {
  if (stale && !isOnCriticalRoute()) void applyUpdate();
}
