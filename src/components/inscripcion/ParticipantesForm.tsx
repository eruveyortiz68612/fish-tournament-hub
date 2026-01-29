import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2, Plus, Phone, Mail } from "lucide-react";
import { toast } from "sonner";

interface Participante {
  nombre: string;
  rol: string;
  telefono: string;
  email: string;
  aceptaReglamento: boolean;
}

interface ParticipantesFormProps {
  initialData: Participante[];
  onSubmit: (data: Participante[]) => void;
  onBack: () => void;
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^\d{10,15}$/;

export function ParticipantesForm({ initialData, onSubmit, onBack }: ParticipantesFormProps) {
  const [participantes, setParticipantes] = useState<Participante[]>(
    initialData.length > 0
      ? initialData
      : [{ nombre: "", rol: "Pescador", telefono: "", email: "", aceptaReglamento: false }]
  );

  const addParticipante = () => {
    setParticipantes([...participantes, { nombre: "", rol: "Pescador", telefono: "", email: "", aceptaReglamento: false }]);
  };

  const removeParticipante = (index: number) => {
    if (participantes.length === 1) {
      toast.error("Debe haber al menos un participante");
      return;
    }
    setParticipantes(participantes.filter((_, i) => i !== index));
  };

  const updateParticipante = (index: number, field: string, value: any) => {
    const updated = [...participantes];
    updated[index] = { ...updated[index], [field]: value };
    setParticipantes(updated);
  };

  const handleSubmit = () => {
    // Validaciones
    const errors: string[] = [];
    participantes.forEach((p, idx) => {
      if (!p.nombre.trim()) errors.push(`Participante ${idx + 1}: Falta el nombre`);
      if (!p.telefono.trim()) {
        errors.push(`Participante ${idx + 1}: Falta el teléfono`);
      } else if (!phoneRegex.test(p.telefono.replace(/\s/g, ''))) {
        errors.push(`Participante ${idx + 1}: Teléfono inválido (10-15 dígitos)`);
      }
      if (!p.email.trim()) {
        errors.push(`Participante ${idx + 1}: Falta el correo electrónico`);
      } else if (!emailRegex.test(p.email)) {
        errors.push(`Participante ${idx + 1}: Correo electrónico inválido`);
      }
      if (!p.aceptaReglamento) errors.push(`Participante ${idx + 1}: Debe aceptar el reglamento`);
    });

    if (errors.length > 0) {
      errors.forEach(e => toast.error(e));
      return;
    }

    onSubmit(participantes);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Participantes</CardTitle>
        <CardDescription>
          Agrega los integrantes del equipo (mínimo 1, máximo 6)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {participantes.map((p, idx) => (
          <div key={idx} className="border rounded-lg p-4 space-y-3">
            <div className="flex justify-between items-center">
              <h4 className="font-medium">Participante {idx + 1}</h4>
              {participantes.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeParticipante(idx)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </div>

            <div className="space-y-2">
              <Label>Nombre Completo</Label>
              <Input
                value={p.nombre}
                onChange={(e) => updateParticipante(idx, "nombre", e.target.value)}
                placeholder="Nombre completo"
              />
            </div>

            <div className="space-y-2">
              <Label>Rol en el Equipo</Label>
              <Input
                value={p.rol}
                onChange={(e) => updateParticipante(idx, "rol", e.target.value)}
                placeholder="Ej: Pescador, Capitán, Ayudante"
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                Teléfono *
              </Label>
              <Input
                type="tel"
                value={p.telefono}
                onChange={(e) => updateParticipante(idx, "telefono", e.target.value)}
                placeholder="10 dígitos (ej: 5551234567)"
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Correo Electrónico *
              </Label>
              <Input
                type="email"
                value={p.email}
                onChange={(e) => updateParticipante(idx, "email", e.target.value)}
                placeholder="correo@ejemplo.com"
              />
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id={`reglamento-${idx}`}
                checked={p.aceptaReglamento}
                onCheckedChange={(checked) =>
                  updateParticipante(idx, "aceptaReglamento", checked)
                }
              />
              <label
                htmlFor={`reglamento-${idx}`}
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                Acepto el reglamento del torneo
              </label>
            </div>
          </div>
        ))}

        {participantes.length < 6 && (
          <Button
            variant="outline"
            onClick={addParticipante}
            className="w-full"
          >
            <Plus className="h-4 w-4 mr-2" />
            Agregar Participante
          </Button>
        )}

        <div className="flex justify-between pt-4">
          <Button variant="outline" onClick={onBack}>
            Atrás
          </Button>
          <Button onClick={handleSubmit}>Continuar</Button>
        </div>
      </CardContent>
    </Card>
  );
}
