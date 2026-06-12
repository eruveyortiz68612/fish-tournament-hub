import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, AlertTriangle, CalendarClock } from "lucide-react";
import { toast } from "sonner";

interface EditarTorneoDialogProps {
  torneo: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

function parseDateParts(iso?: string | null) {
  if (!iso) return { d: "", m: "", a: "" };
  const [a, m, d] = iso.split("-");
  return { d: d ?? "", m: m ?? "", a: a ?? "" };
}

function parseCierre(iso?: string | null) {
  if (!iso) return { fecha: "", hora: "" };
  const dt = new Date(iso);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  const hh = String(dt.getHours()).padStart(2, "0");
  const mi = String(dt.getMinutes()).padStart(2, "0");
  return { fecha: `${yyyy}-${mm}-${dd}`, hora: `${hh}:${mi}` };
}

export function EditarTorneoDialog({ torneo, open, onOpenChange, onSaved }: EditarTorneoDialogProps) {
  const [nombre, setNombre] = useState("");
  const [sede, setSede] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [iniDia, setIniDia] = useState("");
  const [iniMes, setIniMes] = useState("");
  const [iniAnio, setIniAnio] = useState("");
  const [finDia, setFinDia] = useState("");
  const [finMes, setFinMes] = useState("");
  const [finAnio, setFinAnio] = useState("");
  const [cierreFecha, setCierreFecha] = useState("");
  const [cierreHora, setCierreHora] = useState("");
  const [saving, setSaving] = useState(false);
  const [capturasFuera, setCapturasFuera] = useState<number | null>(null);

  useEffect(() => {
    if (!torneo) return;
    setNombre(torneo.nombre ?? "");
    setSede(torneo.sede ?? "");
    setDescripcion(torneo.descripcion ?? "");
    const ini = parseDateParts(torneo.fecha_inicio);
    const fin = parseDateParts(torneo.fecha_fin);
    setIniDia(ini.d); setIniMes(ini.m); setIniAnio(ini.a);
    setFinDia(fin.d); setFinMes(fin.m); setFinAnio(fin.a);
    const c = parseCierre(torneo.cierre_inscripciones);
    setCierreFecha(c.fecha);
    setCierreHora(c.hora);
    setCapturasFuera(null);
  }, [torneo]);

  const buildDateIso = (d: string, m: string, a: string) => {
    if (!d || !m || !a) return null;
    return `${a}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  };

  const checkCapturasFuera = async (iniIso: string, finIso: string) => {
    if (!torneo) return 0;
    const { count } = await supabase
      .from("capturas")
      .select("id", { count: "exact", head: true })
      .eq("torneo_id", torneo.id)
      .eq("estado", "PUBLICADO")
      .or(`fecha_captura.lt.${iniIso},fecha_captura.gt.${finIso}T23:59:59`);
    return count ?? 0;
  };

  const handleSave = async () => {
    if (!torneo) return;
    if (!nombre || !sede) {
      toast.error("Nombre y sede son obligatorios");
      return;
    }
    const iniIso = buildDateIso(iniDia, iniMes, iniAnio);
    const finIso = buildDateIso(finDia, finMes, finAnio);
    if (!iniIso || !finIso) {
      toast.error("Completa las fechas de inicio y fin");
      return;
    }
    if (finIso < iniIso) {
      toast.error("La fecha de fin debe ser igual o posterior a la de inicio");
      return;
    }

    // Verificar capturas fuera de rango (sólo informativo)
    if (capturasFuera === null) {
      const c = await checkCapturasFuera(iniIso, finIso);
      if (c > 0) {
        setCapturasFuera(c);
        toast.warning(`Hay ${c} capturas publicadas fuera del nuevo rango. Revisa y vuelve a guardar para confirmar.`);
        return;
      }
    }

    setSaving(true);
    try {
      const fechasStr = `${iniDia.padStart(2,"0")}/${iniMes.padStart(2,"0")}/${iniAnio} - ${finDia.padStart(2,"0")}/${finMes.padStart(2,"0")}/${finAnio}`;

      let cierreIso: string | null = null;
      if (cierreFecha && cierreHora) {
        cierreIso = new Date(`${cierreFecha}T${cierreHora}:00`).toISOString();
      } else if (cierreFecha) {
        cierreIso = new Date(`${cierreFecha}T23:59:00`).toISOString();
      }

      const diff: Record<string, { antes: any; despues: any }> = {};
      const cmp = (k: string, a: any, b: any) => { if (a !== b) diff[k] = { antes: a, despues: b }; };
      cmp("nombre", torneo.nombre, nombre);
      cmp("sede", torneo.sede, sede);
      cmp("descripcion", torneo.descripcion, descripcion);
      cmp("fecha_inicio", torneo.fecha_inicio, iniIso);
      cmp("fecha_fin", torneo.fecha_fin, finIso);
      cmp("cierre_inscripciones", torneo.cierre_inscripciones, cierreIso);

      const { error } = await supabase
        .from("torneos")
        .update({
          nombre,
          sede,
          descripcion,
          fechas: fechasStr,
          fecha_inicio: iniIso,
          fecha_fin: finIso,
          cierre_inscripciones: cierreIso,
        })
        .eq("id", torneo.id);

      if (error) throw error;

      // Audit log
      const { data: { user } } = await supabase.auth.getUser();
      await supabase.from("audit_log").insert({
        actor_id: user?.id ?? null,
        accion: "EDITAR_TORNEO",
        entidad: "torneos",
        entidad_id: torneo.id,
        detalles_json: { cambios: diff },
      });

      toast.success("Torneo actualizado. La lógica derivada se ajustará automáticamente.");
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || "Error al guardar el torneo");
    } finally {
      setSaving(false);
    }
  };

  if (!torneo) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            Editar torneo
          </DialogTitle>
          <DialogDescription>
            Modifica fechas, sede o nombre. La cuenta regresiva de báscula, premios del primer sábalo y pollas se ajustarán automáticamente.
          </DialogDescription>
        </DialogHeader>

        {torneo.finalizado && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Este torneo está marcado como <strong>finalizado</strong>. Editarlo puede afectar históricos.
            </AlertDescription>
          </Alert>
        )}

        {capturasFuera !== null && capturasFuera > 0 && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Hay <strong>{capturasFuera}</strong> capturas publicadas con fecha fuera del nuevo rango. Si confirmas, permanecerán en el sistema pero quedarán fuera de los días del torneo. Pulsa <strong>Guardar</strong> de nuevo para confirmar.
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Nombre *</Label>
            <Input value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Sede *</Label>
            <Input value={sede} onChange={(e) => setSede(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Descripción</Label>
            <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={2} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fecha de inicio (Día 1) *</Label>
              <div className="grid grid-cols-3 gap-2">
                <Input placeholder="DD" value={iniDia} onChange={(e) => { setIniDia(e.target.value); setCapturasFuera(null); }} maxLength={2} />
                <Input placeholder="MM" value={iniMes} onChange={(e) => { setIniMes(e.target.value); setCapturasFuera(null); }} maxLength={2} />
                <Input placeholder="AAAA" value={iniAnio} onChange={(e) => { setIniAnio(e.target.value); setCapturasFuera(null); }} maxLength={4} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Fecha de fin (Día 2) *</Label>
              <div className="grid grid-cols-3 gap-2">
                <Input placeholder="DD" value={finDia} onChange={(e) => { setFinDia(e.target.value); setCapturasFuera(null); }} maxLength={2} />
                <Input placeholder="MM" value={finMes} onChange={(e) => { setFinMes(e.target.value); setCapturasFuera(null); }} maxLength={2} />
                <Input placeholder="AAAA" value={finAnio} onChange={(e) => { setFinAnio(e.target.value); setCapturasFuera(null); }} maxLength={4} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Cierre de inscripciones (fecha)</Label>
              <Input type="date" value={cierreFecha} onChange={(e) => setCierreFecha(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Cierre de inscripciones (hora)</Label>
              <Input type="time" value={cierreHora} onChange={(e) => setCierreHora(e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Deja en blanco para no tener cierre automático de inscripciones.</p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
