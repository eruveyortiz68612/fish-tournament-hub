import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAppBootstrap } from "@/context/AppBootstrapContext";
import { isTestMode, getTestTorneoId, setTestMode, useTestMode } from "@/lib/testMode";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { FlaskConical } from "lucide-react";
import { getModalidadLabel, type ModalidadTorneo } from "@/lib/torneoConfig";

interface TorneoPrueba {
  id: string;
  nombre: string;
  modalidad: ModalidadTorneo;
}

/**
 * Franja de "Modo prueba" visible solo para staff.
 * Permite encender el modo y elegir el torneo de prueba (Marlín / Junior / Sábalo).
 */
export function TestModeBanner() {
  const { isStaff, user } = useAppBootstrap();
  const { active, torneoId } = useTestMode();
  const [torneos, setTorneos] = useState<TorneoPrueba[]>([]);
  const [open, setOpen] = useState(false);

  const [loaded, setLoaded] = useState(false);

  // Las reglas de la base de datos ya filtran: staff ve todos los torneos de
  // prueba y un participante solo ve aquel en el que su equipo está inscrito.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("torneos")
        .select("id, nombre, modalidad")
        .eq("es_prueba", true)
        .order("modalidad");
      if (!cancelled) {
        setTorneos((data as any) || []);
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, active]);

  // Si no es staff ni participa en ningún torneo de prueba, apagar el modo.
  useEffect(() => {
    if (!loaded) return;
    if (!isStaff && torneos.length === 0 && isTestMode()) setTestMode(false);
  }, [isStaff, loaded, torneos.length]);

  if (!user) return null;
  if (!isStaff && torneos.length === 0) return null;
  if (!active && torneos.length === 0) return null;

  const actual = torneos.find((t) => t.id === (torneoId ?? getTestTorneoId()));

  const toggle = (checked: boolean) => {
    if (checked) {
      const target = actual?.id || torneos[0]?.id;
      if (target) {
        setTestMode(true, target);
        window.location.reload();
      }
    } else {
      setTestMode(false);
      window.location.reload();
    }
  };

  const seleccionar = (id: string) => {
    setTestMode(true, id);
    setOpen(false);
    window.location.reload();
  };

  return (
    <div
      className={
        active
          ? "w-full bg-amber-500 text-amber-950"
          : "w-full bg-muted text-muted-foreground border-b"
      }
    >
      <div className="container flex flex-wrap items-center gap-3 py-2 text-sm">
        <FlaskConical className="h-4 w-4 shrink-0" />
        <span className="font-medium">
          {active
            ? `Modo prueba activo — ${actual?.nombre ?? "torneo de prueba"}`
            : "Modo prueba"}
        </span>
        {active && (
          <span className="hidden sm:inline opacity-80">
            Nada de lo que hagas aquí afecta al torneo real.
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {torneos.length > 1 && (
            <div className="relative">
              <Button
                type="button"
                size="sm"
                variant={active ? "secondary" : "outline"}
                onClick={() => setOpen((v) => !v)}
              >
                Cambiar torneo
              </Button>
              {open && (
                <div className="absolute right-0 mt-1 w-56 rounded-md border bg-popover p-1 shadow-md z-50">
                  {torneos.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => seleccionar(t.id)}
                      className="w-full text-left px-3 py-2 text-sm rounded-sm hover:bg-muted text-popover-foreground"
                    >
                      {getModalidadLabel(t.modalidad)} — {t.nombre}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <Switch checked={active} onCheckedChange={toggle} aria-label="Modo prueba" />
        </div>
      </div>
    </div>
  );
}
