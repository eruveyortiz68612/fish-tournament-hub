import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { applyUpdate, applyPendingUpdateIfSafe, useStaleBuild } from "@/lib/versionGate";
import { isOnCriticalRoute } from "@/lib/safeAutoUpdate";

/**
 * Aviso fijo (no se puede cerrar) cuando hay una versión nueva pero el usuario
 * está en una pantalla donde recargar solo podría perder datos: inscripción,
 * registrar captura, mi equipo, jueceo, pagos.
 *
 * Fuera de esas pantallas la actualización se aplica sola, así que el aviso
 * prácticamente no se ve.
 */
export default function UpdateAvailableBanner() {
  const location = useLocation();
  const staleBuild = useStaleBuild();
  const [pending, setPending] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [onCritical, setOnCritical] = useState(() => isOnCriticalRoute());

  useEffect(() => {
    setOnCritical(isOnCriticalRoute());
    // Al navegar fuera de una pantalla delicada, aplica la actualización pendiente.
    applyPendingUpdateIfSafe();
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handler = () => setPending(true);
    window.addEventListener("pwa-update-available", handler as EventListener);
    return () => window.removeEventListener("pwa-update-available", handler as EventListener);
  }, []);

  const visible = (pending || staleBuild) && onCritical;

  const handleUpdate = async () => {
    if (updating) return;
    setUpdating(true);
    await applyUpdate();
  };

  if (!visible) return null;

  return (
    <div
      role="alert"
      className="fixed top-0 inset-x-0 z-[100] bg-primary text-primary-foreground shadow-md"
    >
      <div className="container flex items-center gap-3 py-2 text-sm">
        <RefreshCw className={`h-4 w-4 shrink-0 ${updating ? "animate-spin" : "animate-spin-slow"}`} />
        <span className="flex-1 truncate">
          {updating ? "Actualizando…" : "Nueva versión disponible. Actualiza para ver la información correcta."}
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
      </div>
    </div>
  );
}
