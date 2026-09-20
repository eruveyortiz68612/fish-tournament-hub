import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { ESPECIES_JUNIOR, getPuntosJunior } from "@/lib/torneoConfig";
import { getMarlinReleasePoints, normalizeMarlinSpecies } from "@/lib/marlinRanking";

const ESPECIES_MARLIN = ["Marlín Azul", "Pez Vela", "Atún Aleta Amarilla", "Dorado", "Wahoo"];

interface Props {
  captura: any | null;
  equipoNombre?: string | null;
  modalidad?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const numberOrNull = (value: string) => {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export function CapturaEditDialog({ captura, equipoNombre, modalidad, open, onOpenChange, onSuccess }: Props) {
  const [pesoKg, setPesoKg] = useState("");
  const [largoCm, setLargoCm] = useState("");
  const [contornoCm, setContornoCm] = useState("");
  const [longitudIn, setLongitudIn] = useState("");
  const [puntos, setPuntos] = useState("");
  const [hora, setHora] = useState("");
  const [motivo, setMotivo] = useState("");
  const [especie, setEspecie] = useState("");
  const [saving, setSaving] = useState(false);

  const isPesaje = captura?.tipo === "PESAJE";
  const isSabalo = modalidad === "SABALO";
  const isJunior = modalidad === "JUNIOR";

  useEffect(() => {
    if (!captura) return;
    setPesoKg(captura.peso_kg != null ? String(captura.peso_kg) : "");
    setLargoCm(captura.largo_cm != null ? String(captura.largo_cm) : "");
    setContornoCm(captura.contorno_cm != null ? String(captura.contorno_cm) : "");
    setLongitudIn(captura.longitud_in != null ? String(captura.longitud_in) : "");
    setPuntos(captura.puntos != null ? String(captura.puntos) : "0");
    setHora(toLocalInput(captura.hora_captura || captura.created_at));
    setEspecie(
      modalidad === "SABALO"
        ? "Sábalo"
        : modalidad === "JUNIOR"
          ? (captura.especie || "")
          : normalizeMarlinSpecies(captura.especie),
    );
    setMotivo("");
  }, [captura, modalidad]);

  const cambiarEspecie = (value: string) => {
    setEspecie(value);
    if (captura?.tipo === "LIBERACION") {
      const nuevos = isJunior
        ? getPuntosJunior(value)
        : getMarlinReleasePoints(value, !!captura?.tag);
      setPuntos(String(nuevos));
    }
  };

  const guardar = async () => {
    if (!captura) return;
    if (motivo.trim().length < 5) {
      toast.error("Escribe el motivo del ajuste (mínimo 5 caracteres)");
      return;
    }
    if (!especie.trim()) {
      toast.error("Selecciona la especie");
      return;
    }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      const especieFinal = isSabalo
        ? "Sábalo"
        : isJunior
          ? especie.trim()
          : normalizeMarlinSpecies(especie);

      const update: Record<string, unknown> = {
        juez_id: user?.id ?? null,
        comentario_juez: `Ajuste del juez: ${motivo.trim()}`,
        especie: especieFinal,
      };

      if (hora) {
        const d = new Date(hora);
        if (!Number.isNaN(d.getTime())) update.hora_captura = d.toISOString();
      }

      if (isPesaje) {
        update.peso_kg = numberOrNull(pesoKg);
        update.largo_cm = numberOrNull(largoCm);
        update.contorno_cm = numberOrNull(contornoCm);
        update.longitud_in = numberOrNull(longitudIn);
        if (isSabalo) update.puntos = numberOrNull(puntos) ?? 0;
      } else {
        update.puntos = numberOrNull(puntos) ?? 0;
      }

      const { error } = await supabase.from("capturas").update(update).eq("id", captura.id);
      if (error) throw error;

      await supabase.from("audit_log").insert([{
        accion: "AJUSTAR_CAPTURA_PUBLICADA",
        entidad: "capturas",
        entidad_id: captura.id,
        actor_id: user?.id,
        detalles_json: {
          motivo: motivo.trim(),
          antes: {
            especie: captura.especie,
            peso_kg: captura.peso_kg,
            largo_cm: captura.largo_cm,
            contorno_cm: captura.contorno_cm,
            longitud_in: captura.longitud_in,
            puntos: captura.puntos,
            hora_captura: captura.hora_captura,
          },
          despues: update,
        } as any,
      }]);

      const detalle = isPesaje
        ? `Nuevo peso registrado: ${numberOrNull(pesoKg) ?? 0} kg.`
        : `Nuevos puntos: ${numberOrNull(puntos) ?? 0} pts.`;
      const cambioEspecie = captura.especie !== especieFinal
        ? ` Especie corregida: ${captura.especie} → ${especieFinal}.`
        : "";
      const errorAviso = await notificarEquipo({
        equipoId: captura.equipo_id,
        tipo: "ajuste_captura",
        titulo: "El juez ajustó una de tus capturas",
        mensaje: `${especieFinal}:${cambioEspecie} ${detalle} Motivo: ${motivo.trim()}`,
      });

      toast.success(
        errorAviso
          ? "Captura actualizada, pero no se pudo avisar al equipo"
          : "Captura actualizada y equipo notificado",
      );
      if (errorAviso) toast.error(errorAviso);
      onOpenChange(false);
      onSuccess();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar la captura");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!saving) onOpenChange(o); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ajustar captura publicada</DialogTitle>
          <DialogDescription>
            {equipoNombre ? `${equipoNombre} · ` : ""}{captura?.especie} · los cambios se reflejan de inmediato en el leaderboard y en las pollas.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Especie</Label>
            {isSabalo ? (
              <Input value="Sábalo" disabled />
            ) : (
              <Select value={especie} onValueChange={cambiarEspecie}>
                <SelectTrigger><SelectValue placeholder="Seleccionar especie" /></SelectTrigger>
                <SelectContent>
                  {isJunior
                    ? ESPECIES_JUNIOR.map((e) => (
                        <SelectItem key={e.especie} value={e.especie}>{e.especie} ({e.puntos} pts)</SelectItem>
                      ))
                    : ESPECIES_MARLIN.map((e) => (
                        <SelectItem key={e} value={e}>{e}</SelectItem>
                      ))}
                </SelectContent>
              </Select>
            )}
            {!isPesaje && !isSabalo && (
              <p className="text-xs text-muted-foreground">Al cambiar la especie los puntos se recalculan automáticamente.</p>
            )}
          </div>

          {isPesaje ? (
            <>
              <div className="space-y-1">
                <Label>Peso (kg)</Label>
                <Input type="number" step="0.1" value={pesoKg} onChange={(e) => setPesoKg(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Largo (cm)</Label>
                  <Input type="number" step="0.1" value={largoCm} onChange={(e) => setLargoCm(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Ancho / contorno (cm)</Label>
                  <Input type="number" step="0.1" value={contornoCm} onChange={(e) => setContornoCm(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Longitud (pulgadas)</Label>
                <Input type="number" step="1" value={longitudIn} onChange={(e) => setLongitudIn(e.target.value)} />
              </div>
              {isSabalo && (
                <div className="space-y-1">
                  <Label>Puntos</Label>
                  <Input type="number" step="0.1" value={puntos} onChange={(e) => setPuntos(e.target.value)} />
                </div>
              )}
            </>
          ) : (
            <div className="space-y-1">
              <Label>Puntos (catch &amp; release)</Label>
              <Input type="number" step={isSabalo ? "0.1" : "1"} value={puntos} onChange={(e) => setPuntos(e.target.value)} />
            </div>
          )}

          <div className="space-y-1">
            <Label>Fecha y hora de captura</Label>
            <Input type="datetime-local" value={hora} onChange={(e) => setHora(e.target.value)} />
            <p className="text-xs text-muted-foreground">Los empates se deciden por la hora de captura.</p>
          </div>

          <div className="space-y-1">
            <Label>Motivo del ajuste *</Label>
            <Textarea
              rows={3}
              maxLength={500}
              placeholder="Ej. El equipo presentó un segundo video donde se aprecia el peso real en báscula."
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={guardar} disabled={saving || motivo.trim().length < 5}>
            {saving ? "Guardando…" : "Guardar ajuste"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
