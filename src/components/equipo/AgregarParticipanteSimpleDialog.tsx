import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipoId: string;
  inscripcionId: string;
  onSuccess: () => void;
}

export function AgregarParticipanteSimpleDialog({ open, onOpenChange, equipoId, inscripcionId, onSuccess }: Props) {
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState("");
  const [rol, setRol] = useState("Pescador");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [acepta, setAcepta] = useState(false);

  useEffect(() => {
    if (open) {
      setNombre("");
      setRol("Pescador");
      setTelefono("");
      setEmail("");
      setAcepta(false);
    }
  }, [open]);

  const handleSave = async () => {
    if (!nombre.trim()) {
      toast.error("El nombre es obligatorio");
      return;
    }
    if (!acepta) {
      toast.error("Debe aceptar el reglamento");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.from("participantes").insert({
        equipo_id: equipoId,
        inscripcion_id: inscripcionId,
        nombre: nombre.trim(),
        rol_en_equipo: rol.trim() || "Pescador",
        telefono: telefono.trim() || null,
        email: email.trim() || null,
        acepta_reglamento: true,
        es_responsable: false,
        estado_pago: "PAGADO",
      } as any);
      if (error) throw error;
      toast.success("Participante agregado");
      onOpenChange(false);
      onSuccess();
    } catch (e: any) {
      console.error("Error agregando participante:", e);
      toast.error(e.message || "No se pudo agregar al participante");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Agregar participante</DialogTitle>
          <DialogDescription>
            Sin costo adicional. Solo puedes agregar integrantes antes de que inicie el torneo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="np-nombre">Nombre completo *</Label>
            <Input id="np-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="np-rol">Rol en el equipo</Label>
            <Input id="np-rol" value={rol} onChange={(e) => setRol(e.target.value)} maxLength={40} placeholder="Ej: Pescador" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="np-tel">Teléfono</Label>
              <Input id="np-tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} maxLength={30} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="np-email">Correo</Label>
              <Input id="np-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox id="np-reglamento" checked={acepta} onCheckedChange={(c) => setAcepta(!!c)} />
            <label htmlFor="np-reglamento" className="text-sm font-medium leading-none">
              Acepta el reglamento del torneo
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Agregar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
