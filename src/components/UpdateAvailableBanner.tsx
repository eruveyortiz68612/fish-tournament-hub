import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Banner que aparece cuando el service worker detecta una versión nueva
 * pero el usuario está en una ruta crítica (inscripción, captura, jueceo, etc.)
 * donde no podemos recargar solos sin riesgo de perder datos.
 *
 * Con `registerType: "autoUpdate"` + `clientsClaim`, el SW nuevo toma control
 * automáticamente y `main.tsx` recarga la pestaña sola cuando es seguro.
 * Este banner es solo el fallback para cuando no es seguro recargar en silencio.
 */
export default function UpdateAvailableBanner() {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const handler = () => {
      setVisible(true);
      setDismissed(false);
    };
    window.addEventListener("pwa-update-available", handler as EventListener);
    return () => window.removeEventListener("pwa-update-available", handler as EventListener);
  }, []);

  // Si lo cierran, reaparece a los 5 minutos
  useEffect(() => {
    if (!dismissed || !visible) return;
    const t = setTimeout(() => setDismissed(false), 5 * 60 * 1000);
    return () => clearTimeout(t);
  }, [dismissed, visible]);

  const handleUpdate = async () => {
    if (updating) return;
    setUpdating(true);
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      }
      if ("caches" in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n).catch(() => false)));
      }
    } catch {
      /* ignore */
    } finally {
      window.location.reload();
    }
  };

  if (!visible || dismissed) return null;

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
