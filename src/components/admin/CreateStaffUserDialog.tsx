import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Loader2 } from "lucide-react";
import { toast } from "sonner";

type AppRole = 'ADMIN' | 'JUEZ' | 'FINANZAS' | 'MARKETING' | 'OPERACIONES';

interface CreateStaffUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUserCreated: () => void;
}

export function CreateStaffUserDialog({ open, onOpenChange, onUserCreated }: CreateStaffUserDialogProps) {
  const [creatingUser, setCreatingUser] = useState(false);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [telefono, setTelefono] = useState("");
  const [role, setRole] = useState<AppRole>("JUEZ");

  const resetForm = () => {
    setNombre("");
    setEmail("");
    setPassword("");
    setTelefono("");
    setRole("JUEZ");
  };

  const handleCreate = async () => {
    if (!nombre || !email || !password) {
      toast.error("Nombre, email y contraseña son obligatorios");
      return;
    }
    if (password.length < 6) {
      toast.error("La contraseña debe tener al menos 6 caracteres");
      return;
    }

    setCreatingUser(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-staff-user', {
        body: {
          nombre,
          email,
          password,
          telefono: telefono || undefined,
          role,
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      toast.success(`Usuario ${email} creado con rol ${role}`);
      resetForm();
      onOpenChange(false);
      onUserCreated();
    } catch (error: any) {
      console.error("Error al crear usuario:", error);
      toast.error(error.message || "Error al crear el usuario");
    } finally {
      setCreatingUser(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Agregar Usuario de Staff
          </DialogTitle>
          <DialogDescription>
            Crea una cuenta con rol asignado. El usuario podrá iniciar sesión inmediatamente.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="new-user-nombre">Nombre Completo *</Label>
            <Input
              id="new-user-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Juan Pérez"
              disabled={creatingUser}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new-user-email">Email *</Label>
            <Input
              id="new-user-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="juan@ejemplo.com"
              disabled={creatingUser}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new-user-password">Contraseña *</Label>
            <Input
              id="new-user-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              disabled={creatingUser}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new-user-telefono">Teléfono</Label>
            <Input
              id="new-user-telefono"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="+52 612 123 4567"
              disabled={creatingUser}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new-user-role">Rol *</Label>
            <Select
              value={role}
              onValueChange={(value) => setRole(value as AppRole)}
              disabled={creatingUser}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar rol" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ADMIN">ADMIN</SelectItem>
                <SelectItem value="JUEZ">JUEZ</SelectItem>
                <SelectItem value="FINANZAS">FINANZAS</SelectItem>
                <SelectItem value="MARKETING">MARKETING</SelectItem>
                <SelectItem value="OPERACIONES">OPERACIONES</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { resetForm(); onOpenChange(false); }} disabled={creatingUser}>
            Cancelar
          </Button>
          <Button onClick={handleCreate} disabled={creatingUser}>
            {creatingUser ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Creando...
              </>
            ) : (
              "Crear Usuario"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
