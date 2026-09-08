import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface EquipoEditable {
  id: string;
  nombre: string;
  capitan: string;
  contacto: string;
  email?: string | null;
  embarcacion?: string | null;
  permiso_num: string;
  permiso_vigencia: string;
  permiso_foto_url: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipo: EquipoEditable;
  onSuccess: () => void;
}

export function EditarEquipoDialog({ open, onOpenChange, equipo, onSuccess }: Props) {
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState(equipo.nombre || "");
  const [capitan, setCapitan] = useState(equipo.capitan || "");
  const [contacto, setContacto] = useState(equipo.contacto || "");
  const [email, setEmail] = useState(equipo.email || "");
  const [embarcacion, setEmbarcacion] = useState(equipo.embarcacion || "");
  const [permisoNum, setPermisoNum] = useState(equipo.permiso_num || "");
  const [permisoVigencia, setPermisoVigencia] = useState(equipo.permiso_vigencia || "");
  const [permisoFile, setPermisoFile] = useState<File | null>(null);

  useEffect(() => {
    if (open) {
      setNombre(equipo.nombre || "");
      setCapitan(equipo.capitan || "");
      setContacto(equipo.contacto || "");
      setEmail(equipo.email || "");
      setEmbarcacion(equipo.embarcacion || "");
      setPermisoNum(equipo.permiso_num || "");
      setPermisoVigencia(equipo.permiso_vigencia || "");
      setPermisoFile(null);
    }
  }, [open, equipo]);

  const handleSave = async () => {
    if (!nombre.trim() || !capitan.trim() || !contacto.trim()) {
      toast.error("Nombre, capitán y contacto son obligatorios");
      return;
    }
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      let permisoFotoUrl = equipo.permiso_foto_url;
      if (permisoFile) {
        if (permisoFile.size > 10 * 1024 * 1024) {
          throw new Error("La imagen del permiso no debe superar 10 MB");
        }
        const ext = permisoFile.name.split(".").pop();
        const fileName = `${user.id}-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("permisos")
          .upload(fileName, permisoFile);
        if (upErr) throw new Error("No se pudo subir la foto del permiso");
        const { data: { publicUrl } } = supabase.storage.from("permisos").getPublicUrl(fileName);
        permisoFotoUrl = publicUrl;
      }

      const { error } = await supabase
        .from("equipos")
        .update({
          nombre: nombre.trim(),
          capitan: capitan.trim(),
          contacto: contacto.trim(),
          email: email.trim(),
          embarcacion: embarcacion.trim() || null,
          permiso_num: permisoNum.trim(),
          permiso_vigencia: permisoVigencia,
          permiso_foto_url: permisoFotoUrl,
        })
        .eq("id", equipo.id);

      if (error) throw error;

      toast.success("Datos del equipo actualizados");
      onOpenChange(false);
      onSuccess();
    } catch (e: any) {
      console.error("Error actualizando equipo:", e);
      toast.error(e.message || "No se pudieron guardar los cambios");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar datos del equipo</DialogTitle>
          <DialogDescription>
            Puedes modificar esta información mientras el torneo no haya iniciado.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="eq-nombre">Nombre del equipo *</Label>
            <Input id="eq-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="eq-embarcacion">Embarcación</Label>
            <Input id="eq-embarcacion" value={embarcacion} onChange={(e) => setEmbarcacion(e.target.value)} maxLength={80} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="eq-capitan">Capitán *</Label>
            <Input id="eq-capitan" value={capitan} onChange={(e) => setCapitan(e.target.value)} maxLength={80} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="eq-contacto">Teléfono de contacto *</Label>
              <Input id="eq-contacto" value={contacto} onChange={(e) => setContacto(e.target.value)} maxLength={30} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eq-email">Correo</Label>
              <Input id="eq-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="eq-permiso">Matrícula / permiso</Label>
              <Input id="eq-permiso" value={permisoNum} onChange={(e) => setPermisoNum(e.target.value)} maxLength={60} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eq-vigencia">Vigencia del permiso</Label>
              <Input id="eq-vigencia" type="date" value={permisoVigencia} onChange={(e) => setPermisoVigencia(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="eq-foto">Reemplazar foto del permiso</Label>
            <Input
              id="eq-foto"
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => setPermisoFile(e.target.files?.[0] || null)}
            />
            <p className="text-xs text-muted-foreground">Opcional. Máximo 10 MB.</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Guardar cambios
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
