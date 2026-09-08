import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface ParticipanteEditable {
  id: string;
  nombre: string;
  rol_en_equipo: string;
  telefono?: string | null;
  email?: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  participante: ParticipanteEditable | null;
  onSuccess: () => void;
}

export function EditarParticipanteDialog({ open, onOpenChange, participante, onSuccess }: Props) {
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState("");
  const [rol, setRol] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (open && participante) {
      setNombre(participante.nombre || "");
      setRol(participante.rol_en_equipo || "");
      setTelefono(participante.telefono || "");
      setEmail(participante.email || "");
    }
  }, [open, participante]);

  const handleSave = async () => {
    if (!participante) return;
    if (!nombre.trim()) {
      toast.error("El nombre es obligatorio");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase
        .from("participantes")
        .update({
          nombre: nombre.trim(),
          rol_en_equipo: rol.trim() || "Participante",
          telefono: telefono.trim() || null,
          email: email.trim() || null,
        })
        .eq("id", participante.id);
      if (error) throw error;
      toast.success("Participante actualizado");
      onOpenChange(false);
      onSuccess();
    } catch (e: any) {
      console.error("Error actualizando participante:", e);
      toast.error(e.message || "No se pudo guardar el cambio");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Editar participante</DialogTitle>
          <DialogDescription>
            Los cambios solo son posibles antes de que inicie el torneo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="p-nombre">Nombre *</Label>
            <Input id="p-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="p-rol">Rol en el equipo</Label>
            <Input id="p-rol" value={rol} onChange={(e) => setRol(e.target.value)} maxLength={40} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="p-tel">Teléfono</Label>
              <Input id="p-tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} maxLength={30} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-email">Correo</Label>
              <Input id="p-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
