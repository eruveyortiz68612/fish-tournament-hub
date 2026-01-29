import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Tag, Clock } from "lucide-react";
import { toast } from "sonner";

interface PrecioEscalonado {
  id: string;
  nombre: string;
  monto: number;
  fecha_fin: string;
}

interface PollasSelectionProps {
  pollas: any[];
  selected: string[];
  torneo: any;
  precioVigente?: PrecioEscalonado | null;
  onSubmit: (selected: string[]) => void;
  onBack: () => void;
}

export function PollasSelection({ pollas, selected, torneo, precioVigente, onSubmit, onBack }: PollasSelectionProps) {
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

  // Usar precio vigente o base
  const costoInscripcion = precioVigente?.monto || torneo?.costo_inscripcion || 200000;
  const precioBase = torneo?.costo_inscripcion || 200000;
  const totalConInscripcion = costoInscripcion + total;
  const ahorro = precioVigente ? precioBase - precioVigente.monto : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Selecciona tus Pollas</CardTitle>
        <CardDescription>
          Elige las pollas en las que deseas participar (opcional)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Early Bird Banner */}
        {precioVigente && (
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 border border-green-200 dark:border-green-800 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Tag className="h-5 w-5 text-green-600 mt-0.5 shrink-0" />
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-green-700 dark:text-green-400">
                    {precioVigente.nombre}
                  </span>
                  <Badge className="bg-green-500 text-white text-xs">
                    Ahorra ${(ahorro / 100).toLocaleString('en-US')}
                  </Badge>
                </div>
                <p className="text-sm text-green-600 dark:text-green-400 flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Válido hasta {new Date(precioVigente.fecha_fin).toLocaleDateString('es-MX', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>
            </div>
          </div>
        )}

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
            <div className="flex items-center gap-2">
              <span>{precioVigente ? precioVigente.nombre : "Inscripción Base"}:</span>
              {precioVigente && (
                <Badge variant="outline" className="text-xs text-green-600 border-green-300">
                  Early Bird
                </Badge>
              )}
            </div>
            <div className="text-right">
              <span className="font-medium">${(costoInscripcion / 100).toLocaleString('en-US')} MXN</span>
              {precioVigente && (
                <span className="text-xs text-muted-foreground line-through ml-2">
                  ${(precioBase / 100).toLocaleString('en-US')}
                </span>
              )}
            </div>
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
