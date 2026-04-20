import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, User } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { MODALIDADES_PARTICIPACION_JUNIOR } from "@/lib/torneoConfig";
import { toast } from "sonner";

export interface JuniorParticipante {
  nombre: string;
  fecha_nacimiento: string; // YYYY-MM-DD, opcional pero recomendado
}

export interface JuniorFormData {
  responsable: {
    nombre: string;
    email: string;
    telefono: string;
  };
  participantes: JuniorParticipante[];
  modalidadParticipacion: string;
}

interface ParticipantesJuniorFormProps {
  initialData: JuniorFormData;
  onSubmit: (data: JuniorFormData) => void;
  onBack?: () => void;
}

export function ParticipantesJuniorForm({ initialData, onSubmit, onBack }: ParticipantesJuniorFormProps) {
  const [responsable, setResponsable] = useState(initialData.responsable);
  const [participantes, setParticipantes] = useState<JuniorParticipante[]>(
    initialData.participantes.length > 0 ? initialData.participantes : [{ nombre: "", fecha_nacimiento: "" }]
  );
  const [modalidad, setModalidad] = useState(initialData.modalidadParticipacion);

  const addParticipante = () => {
    setParticipantes([...participantes, { nombre: "", fecha_nacimiento: "" }]);
  };

  const removeParticipante = (index: number) => {
    if (participantes.length === 1) {
      toast.error("Debe haber al menos 1 participante");
      return;
    }
    setParticipantes(participantes.filter((_, i) => i !== index));
  };

  const updateParticipante = (index: number, field: keyof JuniorParticipante, value: string) => {
    const updated = [...participantes];
    updated[index] = { ...updated[index], [field]: value };
    setParticipantes(updated);
  };

  const handleSubmit = () => {
    if (!responsable.nombre.trim() || !responsable.email.trim() || !responsable.telefono.trim()) {
      toast.error("Completa los datos del adulto responsable");
      return;
    }
    if (!modalidad) {
      toast.error("Selecciona la modalidad de participación");
      return;
    }
    for (let i = 0; i < participantes.length; i++) {
      if (!participantes[i].nombre.trim()) {
        toast.error(`Falta el nombre del participante ${i + 1}`);
        return;
      }
    }
    // Check duplicate names
    const names = participantes.map((p) => p.nombre.trim().toLowerCase());
    if (new Set(names).size !== names.length) {
      toast.error("Hay nombres de participante duplicados");
      return;
    }

    onSubmit({
      responsable,
      participantes: participantes.map((p) => ({
        nombre: p.nombre.trim(),
        fecha_nacimiento: p.fecha_nacimiento || "",
      })),
      modalidadParticipacion: modalidad,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos del Equipo Junior</CardTitle>
        <CardDescription>
          Registra al adulto responsable y a los participantes (niños/as). Puedes agregar tantos como quieras.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Adulto responsable */}
        <div className="space-y-4">
          <h3 className="font-semibold flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Adulto Responsable
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="resp-nombre">Nombre completo *</Label>
              <Input
                id="resp-nombre"
                value={responsable.nombre}
                onChange={(e) => setResponsable({ ...responsable, nombre: e.target.value })}
                placeholder="Nombre del adulto responsable"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="resp-email">Email *</Label>
              <Input
                id="resp-email"
                type="email"
                value={responsable.email}
                onChange={(e) => setResponsable({ ...responsable, email: e.target.value })}
                placeholder="contacto@ejemplo.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="resp-tel">Teléfono *</Label>
              <Input
                id="resp-tel"
                type="tel"
                value={responsable.telefono}
                onChange={(e) => setResponsable({ ...responsable, telefono: e.target.value })}
                placeholder="+52 123 456 7890"
              />
            </div>
          </div>
        </div>

        <Separator />

        {/* Modalidad */}
        <div className="space-y-2">
          <Label>Modalidad de Participación * (aplica a todos los participantes)</Label>
          <Select value={modalidad} onValueChange={setModalidad}>
            <SelectTrigger>
              <SelectValue placeholder="Selecciona modalidad" />
            </SelectTrigger>
            <SelectContent>
              {MODALIDADES_PARTICIPACION_JUNIOR.map((m) => (
                <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Participantes dinámicos */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Participantes ({participantes.length})</h3>
            <Button type="button" variant="outline" size="sm" onClick={addParticipante}>
              <Plus className="h-4 w-4 mr-1" />
              Agregar participante
            </Button>
          </div>

          <div className="space-y-3">
            {participantes.map((p, idx) => (
              <Card key={idx} className="bg-muted/30">
                <CardContent className="pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Participante {idx + 1}</span>
                    {participantes.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeParticipante(idx)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="grid md:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor={`p-nombre-${idx}`}>Nombre completo *</Label>
                      <Input
                        id={`p-nombre-${idx}`}
                        value={p.nombre}
                        onChange={(e) => updateParticipante(idx, "nombre", e.target.value)}
                        placeholder="Nombre del niño/a"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`p-fecha-${idx}`}>Fecha de nacimiento (opcional)</Label>
                      <Input
                        id={`p-fecha-${idx}`}
                        type="date"
                        value={p.fecha_nacimiento}
                        onChange={(e) => updateParticipante(idx, "fecha_nacimiento", e.target.value)}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Cada participante paga su propia inscripción. El total se calcula automáticamente.
          </p>
        </div>

        <div className="flex justify-between pt-4">
          {onBack ? (
            <Button variant="outline" onClick={onBack}>Atrás</Button>
          ) : <div />}
          <Button onClick={handleSubmit}>Continuar</Button>
        </div>
      </CardContent>
    </Card>
  );
}
