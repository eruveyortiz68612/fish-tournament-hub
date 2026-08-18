import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { shouldAutoReload, startActivityTracking, isOnCriticalRoute } from "./lib/safeAutoUpdate";
import {
  autoResetOnVersionChange,
  fullAppReset,
  maybeHandleResetParam,
} from "./lib/appReset";


/**
 * Compara el build id que está corriendo en esta pestaña contra el build id
 * que el servidor está sirviendo realmente en /index.html. Si no coinciden,
 * significa que un SW viejo (o cache HTTP) entregó HTML obsoleto: forzamos
 * un auto-reset completo (preservando sesión) y recargamos.
 *
 * Esto es lo que destraba los perfiles de browser que se quedaron pegados.
 * Devuelve true si va a recargar (caller debe abortar).
 */
async function detectServerVersionMismatch(currentBuildId: string | null): Promise<boolean> {
  if (!currentBuildId) return false;
  try {
    const res = await fetch(`/index.html?_v=${Date.now()}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!res.ok) return false;
    const html = await res.text();
    const m = html.match(/\/assets\/index-([^./"']+)\.js/);
    const serverBuildId = m ? m[1] : null;
    if (!serverBuildId) return false;
    if (serverBuildId === currentBuildId) return false;

    const FLAG = "mdg-server-mismatch-fixed-" + serverBuildId;
    if (sessionStorage.getItem(FLAG)) return false;
    sessionStorage.setItem(FLAG, "1");

    console.warn(
      `[update] Server build ${serverBuildId} != current ${currentBuildId}. ` +
      `Desligando identidad local y recargando.`,
    );
    // Limpieza fuerte: SW + caches + IndexedDB pero preserva sesión Supabase.
    await fullAppReset({ preserveAuth: true });
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}


function getCurrentBuildId(): string | null {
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

async function bootstrap() {
  // 1) Recurso de emergencia: ?resetApp=1 / ?sw=off / ?unlinkUser=1.
  if (maybeHandleResetParam()) return;

  // 2) Auto-reset si el bundle cambió desde la última visita (preserva sesión).
  if (await autoResetOnVersionChange()) return;

  // 3) Validación temprana: si el HTML que sirve el servidor apunta a otro
  //    build, recargar AHORA antes de montar la app con identidad cacheada.
  if (await detectServerVersionMismatch(getCurrentBuildId())) return;

  // 4) Si hay SW, prepararlo.

  if ("serviceWorker" in navigator) {
    const isInIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    const isPreviewOrDev =
      isInIframe ||
      location.hostname.includes("id-preview--") ||
      location.hostname.includes("lovableproject.com") ||
      location.hostname.includes("preview") ||
      location.hostname === "localhost" ||
      location.port === "8080";

    if (isPreviewOrDev) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((reg) => reg.unregister());
      });
      caches.keys().then((names) => {
        names.forEach((name) => caches.delete(name));
      });
    } else {
      startActivityTracking();
      let reloading = false;
      let pendingReload = false;

      const safeReloadOrNotify = (reg: ServiceWorkerRegistration | null) => {
        if (reloading) return;
        if (shouldAutoReload()) {
          reloading = true;
          window.location.reload();
          return;
        }
        pendingReload = true;
        if (reg) {
          window.dispatchEvent(
            new CustomEvent("pwa-update-available", { detail: reg }),
          );
        }
      };

      navigator.serviceWorker.addEventListener("controllerchange", () => {
        safeReloadOrNotify(null);
      });

      setInterval(() => {
        if (pendingReload && !reloading && shouldAutoReload()) {
          reloading = true;
          window.location.reload();
        }
      }, 10_000);

      const notifyUpdateAvailable = (reg: ServiceWorkerRegistration) => {
        window.dispatchEvent(
          new CustomEvent("pwa-update-available", { detail: reg }),
        );
      };

      window.addEventListener("load", () => {
        // Revalidación periódica: detecta versiones nuevas durante la sesión.
        // Nunca durante una ruta crítica (inscripción, captura, pago): forzar
        // un reset ahí borraría el formulario que el usuario está llenando.
        const buildId = getCurrentBuildId();
        setInterval(() => {
          if (isOnCriticalRoute()) return;
          void detectServerVersionMismatch(buildId);
        }, 5 * 60 * 1000);




        navigator.serviceWorker
          .register("/sw.js", { scope: "/" })
          .then((reg) => {
            console.log("SW registered, scope:", reg.scope);
            reg.update().catch(() => {});

            if (reg.waiting && navigator.serviceWorker.controller) {
              notifyUpdateAvailable(reg);
            }

            reg.addEventListener("updatefound", () => {
              const installing = reg.installing;
              if (!installing) return;
              installing.addEventListener("statechange", () => {
                if (
                  installing.state === "installed" &&
                  navigator.serviceWorker.controller
                ) {
                  notifyUpdateAvailable(reg);
                }
              });
            });

            setInterval(() => {
              reg.update().catch(() => {});
            }, 30_000);
          })
          .catch((err) => {
            console.warn("SW registration failed:", err);
          });
      });
    }
  }

  createRoot(document.getElementById("root")!).render(<App />);
}

void bootstrap();
