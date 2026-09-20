import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { applyUpdate } from "@/lib/versionGate";

interface StaleBuildCardProps {
  description?: string;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

/**
 * Tarjeta bloqueante que se muestra cuando el teléfono está corriendo una
 * copia vieja de la app. Reutilizada en Registrar Captura y Clasificación.
 */
export default function StaleBuildCard({
  description = "Estás viendo una copia vieja de la app guardada en tu teléfono, por eso la información puede no coincidir. Actualiza ahora: solo toma unos segundos y no pierdes nada.",
  secondaryLabel,
  onSecondary,
}: StaleBuildCardProps) {
  return (
    <div className="container py-12">
      <div className="max-w-2xl mx-auto">
        <Card className="border-warning">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Tienes una versión antigua de la app</CardTitle>
            <CardDescription className="text-base">{description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full" onClick={() => void applyUpdate()}>
              Actualizar ahora
            </Button>
            {secondaryLabel && onSecondary && (
              <Button variant="ghost" className="w-full" onClick={onSecondary}>
                {secondaryLabel}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
