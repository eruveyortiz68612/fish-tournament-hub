import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { toast } from "sonner";

interface PollasSelectionProps {
  pollas: any[];
  selected: string[];
  torneo: any;
  onSubmit: (selected: string[]) => void;
  onBack: () => void;
}

export function PollasSelection({ pollas, selected, torneo, onSubmit, onBack }: PollasSelectionProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(selected);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    validateSelection(selectedIds);
  }, [selectedIds]);

  const validateSelection = (ids: string[]) => {
    const selectedPollas = pollas.filter(p => ids.includes(p.id));
    
    // Validar jerarquías
    const hasMedia = selectedPollas.some(p => p.nombre.includes("Media"));
    const hasMamastrosa = selectedPollas.some(p => p.nombre.includes("Mamastrosa"));
    const hasMini = selectedPollas.some(p => p.nombre.includes("Mini"));

    if (hasMedia && !hasMini) {
      setValidationError("Para seleccionar 'Media' debes incluir 'Mini'");
      return false;
    }

    if (hasMamastrosa && (!hasMini || !hasMedia)) {
      setValidationError("Para seleccionar 'Mamastrosa' debes incluir 'Mini' y 'Media'");
      return false;
    }

    setValidationError(null);
    return true;
  };

  const togglePolla = (pollaId: string) => {
    const newSelection = selectedIds.includes(pollaId)
      ? selectedIds.filter(id => id !== pollaId)
      : [...selectedIds, pollaId];
    
    setSelectedIds(newSelection);
  };

  const handleSubmit = () => {
    // Las pollas son opcionales, solo validar jerarquías si hay selección
    if (selectedIds.length > 0 && !validateSelection(selectedIds)) {
      toast.error(validationError || "Selección inválida");
      return;
    }

    onSubmit(selectedIds);
  };

  const total = pollas
    .filter(p => selectedIds.includes(p.id))
    .reduce((sum, p) => sum + p.monto, 0);

  // Agregar costo de inscripción base
  const costoInscripcion = torneo?.costo_inscripcion || 200000;
  const totalConInscripcion = costoInscripcion + total;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Selecciona tus Pollas</CardTitle>
        <CardDescription>
          Elige las pollas en las que deseas participar (opcional)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {validationError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{validationError}</AlertDescription>
          </Alert>
        )}

        <div className="grid gap-4">
          {pollas.map((polla) => {
            const isSelected = selectedIds.includes(polla.id);
            const requiere = polla.requiere_id
              ? pollas.find(p => p.id === polla.requiere_id)
              : null;

            return (
              <div
                key={polla.id}
                className={`border rounded-lg p-4 cursor-pointer transition-all ${
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-muted hover:border-primary/50"
                }`}
                onClick={() => togglePolla(polla.id)}
              >
                <div className="flex items-start space-x-3">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => togglePolla(polla.id)}
                  />
                  <div className="flex-1">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-semibold">{polla.nombre}</h4>
                        {polla.descripcion && (
                          <p className="text-sm text-muted-foreground mt-1">
                            {polla.descripcion}
                          </p>
                        )}
                        {requiere && (
                          <p className="text-xs text-warning mt-1">
                            * Requiere: {requiere.nombre}
                          </p>
                        )}
                      </div>
                      <span className="font-bold text-lg text-primary">
                        ${(polla.monto / 100).toLocaleString('en-US')} MXN
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t pt-4 space-y-2">
          <div className="flex justify-between items-center text-sm">
            <span>Inscripción Base:</span>
            <span className="font-medium">${(costoInscripcion / 100).toLocaleString('en-US')} MXN</span>
          </div>
          {total > 0 && (
            <div className="flex justify-between items-center text-sm">
              <span>Pollas Seleccionadas:</span>
              <span className="font-medium">${(total / 100).toLocaleString('en-US')} MXN</span>
            </div>
          )}
          <div className="flex justify-between items-center text-lg font-bold border-t pt-2">
            <span>Total:</span>
            <span className="text-primary">${(totalConInscripcion / 100).toLocaleString('en-US')} MXN</span>
          </div>
        </div>

        <div className="flex justify-between pt-4">
          <Button variant="outline" onClick={onBack}>
            Atrás
          </Button>
          <Button onClick={handleSubmit} disabled={!!validationError}>
            Continuar
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
