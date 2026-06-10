import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  shouldAutoReload,
  startActivityTracking,
} from "@/lib/safeAutoUpdate";

/**
 * Banner sticky que aparece cuando el service worker detecta una nueva
 * versión esperando para activarse. Al confirmar, le envía SKIP_WAITING al
 * worker; el `controllerchange` de `main.tsx` recargará la pestaña.
 *
 * Además: si el usuario está en una ruta segura y lleva un rato inactivo
 * (o la pestaña está oculta), dispara la actualización por sí solo, sin
 * obligar al usuario a tocar el botón. Ver `shouldAutoReload`.
 *
 * El usuario puede cerrarlo, pero reaparece a los 5 minutos para insistir.
 */
export default function UpdateAvailableBanner() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const autoTriggeredRef = useRef(false);

  useEffect(() => {
    startActivityTracking();
    const handler = (event: Event) => {
      const reg = (event as CustomEvent<ServiceWorkerRegistration>).detail;
      if (reg) {
        setRegistration(reg);
        setDismissed(false);
      }
    };
    window.addEventListener("pwa-update-available", handler as EventListener);
    return () => window.removeEventListener("pwa-update-available", handler as EventListener);
  }, []);

  // Si lo cierran, reaparece a los 5 minutos
  useEffect(() => {
    if (!dismissed || !registration) return;
    const t = setTimeout(() => setDismissed(false), 5 * 60 * 1000);
    return () => clearTimeout(t);
  }, [dismissed, registration]);

  const triggerUpdate = async (reg: ServiceWorkerRegistration) => {
    // Fallback: si el controllerchange no dispara recarga en 2s,
    // forzamos la actualización limpiando SW y caches.
    const hardReloadTimer = window.setTimeout(async () => {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      } catch {
        /* ignore */
      } finally {
        window.location.reload();
      }
    }, 2000);

    // Limpiar el timer si la recarga normal ocurre
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => window.clearTimeout(hardReloadTimer),
      { once: true },
    );

    try {
      await reg.update().catch(() => {});
      const waiting = reg.waiting;
      if (waiting) {
        waiting.postMessage({ type: "SKIP_WAITING" });
      }
    } catch {
      /* el fallback se encarga */
    }
  };

  // Auto-recarga silenciosa cuando es seguro
  useEffect(() => {
    if (!registration) return;
    const interval = setInterval(() => {
      if (autoTriggeredRef.current) return;
      if (shouldAutoReload()) {
        autoTriggeredRef.current = true;
        triggerUpdate(registration);
      }
    }, 10_000);
    return () => clearInterval(interval);
  }, [registration]);

  if (!registration || dismissed) return null;

  const handleUpdate = () => {
    if (updating) return;
    setUpdating(true);
    triggerUpdate(registration);
  };

  return (
    <div
      role="alert"
      className="fixed top-0 inset-x-0 z-[100] bg-primary text-primary-foreground shadow-md"
    >
      <div className="container flex items-center gap-3 py-2 text-sm">
        <RefreshCw className={`h-4 w-4 shrink-0 ${updating ? "animate-spin" : "animate-spin-slow"}`} />
        <span className="flex-1 truncate">
          {updating ? "Actualizando…" : "Nueva versión disponible. Actualiza para evitar errores."}
        </span>
        <Button
          size="sm"
          variant="secondary"
          onClick={handleUpdate}
          disabled={updating}
          className="h-7"
        >
          {updating ? "Actualizando…" : "Actualizar ahora"}
        </Button>
        <button
          type="button"
          aria-label="Cerrar aviso"
          onClick={() => setDismissed(true)}
          className="p-1 rounded hover:bg-primary-foreground/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
