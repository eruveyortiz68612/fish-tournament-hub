/**
 * Limpieza completa del estado local de la app en este navegador.
 *
 * Borra:
 *  - Service workers registrados
 *  - Cache Storage (todos los caches del origin de la app)
 *  - IndexedDB (offline DB de la app)
 *  - localStorage y sessionStorage del origin
 *
 * Pensado para destrabar perfiles de browser que quedaron con bundle/SW viejo,
 * o como recurso de emergencia vía `?resetApp=1` / `?sw=off` en la URL.
 *
 * NOTA: cerrar sesión del backend NO es necesario; al borrar el storage local
 * la sesión de Supabase desaparece de este navegador (los tokens viven en
 * localStorage).
 */

import { supabase } from "@/integrations/supabase/client";
import { offlineDB } from "@/lib/offlineDB";

/**
 * Desliga al usuario actual de este navegador SIN borrar datos del torneo
 * (capturas offline, sync queue, torneos cacheados). Usar en logout y en
 * recuperación cuando la app quedó "enganchada" a un usuario.
 */
export async function clearLocalIdentity(): Promise<void> {
  // 1) Marca explícita para que el bootstrap NO restaure ningún cache de usuario
  try { localStorage.setItem("mdg-user-signed-out", "1"); } catch {}

  // 2) Cierra sesión en backend (best-effort)
  try { await supabase.auth.signOut({ scope: "global" } as any); } catch {}

  // 3) Borra tokens Supabase del localStorage
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith("sb-") && k.endsWith("-auth-token")) toRemove.push(k);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}

  // 4) Borra sesión offline + caches de identidad (profile_*, roles_*, cred_*, has_inscription_*)
  try { await offlineDB.clearSession(); } catch {}
  try { await offlineDB.clearIdentityCache(); } catch {}

  // 5) Limpia flags de sesión en sessionStorage
  try {
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k) keys.push(k);
    }
    keys
      .filter((k) => k.startsWith("mdg-") || k.startsWith("sb-"))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {}
}

export interface FullAppResetOptions {
  /**
   * Si true, preserva los tokens de sesión de Supabase (`sb-*-auth-token`)
   * para que el usuario no tenga que volver a loguearse después del reset.
   * Útil cuando el reset se hace por una actualización de versión, no por
   * un problema de credenciales.
   */
  preserveAuth?: boolean;
}

export async function fullAppReset(opts: FullAppResetOptions = {}): Promise<void> {
  const { preserveAuth = false } = opts;

  // Guarda los tokens de Supabase antes de limpiar localStorage
  const preserved: Record<string, string> = {};
  if (preserveAuth) {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (k.startsWith("sb-") && k.endsWith("-auth-token")) {
          const v = localStorage.getItem(k);
          if (v !== null) preserved[k] = v;
        }
      }
    } catch {
      /* ignore */
    }
  }

  // 1) Service workers
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
  } catch {
    /* ignore */
  }

  // 2) Cache Storage
  try {
    if ("caches" in window) {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n).catch(() => false)));
    }
  } catch {
    /* ignore */
  }

  // 3) IndexedDB
  try {
    const anyIndexed = indexedDB as IDBFactory & {
      databases?: () => Promise<{ name?: string }[]>;
    };
    if (anyIndexed && typeof anyIndexed.databases === "function") {
      const dbs = await anyIndexed.databases();
      await Promise.all(
        (dbs || [])
          .map((d) => d.name)
          .filter((n): n is string => !!n)
          .map(
            (name) =>
              new Promise<void>((resolve) => {
                try {
                  const req = indexedDB.deleteDatabase(name);
                  req.onsuccess = () => resolve();
                  req.onerror = () => resolve();
                  req.onblocked = () => resolve();
                } catch {
                  resolve();
                }
              }),
          ),
      );
    } else {
      // Fallback: borra nombres conocidos de la app
      const knownDbs = ["masters-offline-db", "masters-del-golfo", "localforage"];
      await Promise.all(
        knownDbs.map(
          (name) =>
            new Promise<void>((resolve) => {
              try {
                const req = indexedDB.deleteDatabase(name);
                req.onsuccess = () => resolve();
                req.onerror = () => resolve();
                req.onblocked = () => resolve();
              } catch {
                resolve();
              }
            }),
        ),
      );
    }
  } catch {
    /* ignore */
  }

  // 4) Storage del origin (incluye tokens de Supabase y flags de versión)
  try {
    localStorage.clear();
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.clear();
  } catch {
    /* ignore */
  }

  // 5) Restaura tokens de auth si se pidió preservar sesión
  if (preserveAuth) {
    try {
      for (const [k, v] of Object.entries(preserved)) {
        localStorage.setItem(k, v);
      }
    } catch {
      /* ignore */
    }
  }
}

/**
 * Compara el build actual (hash del bundle principal) con el último visto
 * y, si cambió, ejecuta `fullAppReset({ preserveAuth: true })` y recarga
 * UNA sola vez. Devuelve true si va a recargar.
 *
 * - Primera visita (sin build previo): solo guarda el build, no recarga.
 * - Cambios de versión: limpia SW + caches + IndexedDB + storage, preserva
 *   sesión, recarga.
 * - Idempotente: el flag `mdg-autoreset-<build>` evita bucles.
 */
export async function autoResetOnVersionChange(): Promise<boolean> {
  try {
    // Detecta el build id desde el <script src="/assets/index-XXX.js">
    const scripts = document.getElementsByTagName("script");
    let buildId: string | null = null;
    for (let i = 0; i < scripts.length; i++) {
      const src = scripts[i].getAttribute("src") || "";
      const m = src.match(/\/assets\/index-([^./]+)\.js/);
      if (m) {
        buildId = m[1];
        break;
      }
    }
    if (!buildId) return false; // dev mode

    const KEY = "mdg-app-build";
    const NUKED = "mdg-autoreset-" + buildId;
    const prev = localStorage.getItem(KEY);

    if (prev === buildId) return false;
    if (sessionStorage.getItem(NUKED)) {
      localStorage.setItem(KEY, buildId);
      return false;
    }

    // Primera visita: solo registra el build, no limpia ni recarga
    if (prev === null) {
      localStorage.setItem(KEY, buildId);
      return false;
    }

    sessionStorage.setItem(NUKED, "1");
    await fullAppReset({ preserveAuth: true });
    localStorage.setItem(KEY, buildId);
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}


/**
 * Si la URL incluye ?resetApp=1 / ?sw=off (limpieza total) o ?unlinkUser=1
 * (solo desliga identidad, preserva torneo/capturas), ejecuta la acción y
 * recarga la página sin el parámetro. Devuelve true si va a recargar.
 */
export function maybeHandleResetParam(): boolean {
  try {
    const url = new URL(window.location.href);
    const hasFullReset =
      url.searchParams.has("resetApp") || url.searchParams.get("sw") === "off";
    const hasUnlink = url.searchParams.get("unlinkUser") === "1";
    if (!hasFullReset && !hasUnlink) return false;

    const FLAG = "mdg-reset-in-progress";
    if (sessionStorage.getItem(FLAG)) {
      sessionStorage.removeItem(FLAG);
      url.searchParams.delete("resetApp");
      url.searchParams.delete("sw");
      url.searchParams.delete("unlinkUser");
      window.history.replaceState({}, "", url.toString());
      return false;
    }

    sessionStorage.setItem(FLAG, "1");

    const action = hasFullReset ? fullAppReset() : clearLocalIdentity();
    void action.finally(() => {
      url.searchParams.delete("resetApp");
      url.searchParams.delete("sw");
      url.searchParams.delete("unlinkUser");
      window.location.replace(url.toString());
    });

    return true;
  } catch {
    return false;
  }
}

