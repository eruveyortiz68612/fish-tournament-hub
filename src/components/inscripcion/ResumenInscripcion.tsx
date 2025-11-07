import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Loader2 } from "lucide-react";

interface ResumenInscripcionProps {
  equipo: any;
  participantes: any[];
  pollas: any[];
  onBack: () => void;
  onSubmit: () => void;
  loading: boolean;
}

export function ResumenInscripcion({
  equipo,
  participantes,
  pollas,
  onBack,
  onSubmit,
  loading,
}: ResumenInscripcionProps) {
  const total = pollas.reduce((sum, p) => sum + p.monto, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Resumen de Inscripción</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Equipo */}
        <div>
          <h3 className="font-semibold mb-2">Datos del Equipo</h3>
          <div className="text-sm space-y-1 text-muted-foreground">
            <p><span className="font-medium">Nombre:</span> {equipo.nombre}</p>
            <p><span className="font-medium">Capitán:</span> {equipo.capitan}</p>
            <p><span className="font-medium">Contacto:</span> {equipo.contacto}</p>
            <p><span className="font-medium">Permiso:</span> {equipo.permisoNum}</p>
            <p><span className="font-medium">Vigencia:</span> {equipo.permisoVigencia}</p>
          </div>
        </div>

        <Separator />

        {/* Participantes */}
        <div>
          <h3 className="font-semibold mb-2">Participantes ({participantes.length})</h3>
          <div className="space-y-2">
            {participantes.map((p, idx) => (
              <div key={idx} className="text-sm">
                <span className="font-medium">{p.nombre}</span> - {p.rol}
              </div>
            ))}
          </div>
        </div>

        <Separator />

        {/* Pollas */}
        <div>
          <h3 className="font-semibold mb-2">Pollas Seleccionadas</h3>
          <div className="space-y-2">
            {pollas.map((p) => (
              <div key={p.id} className="flex justify-between text-sm">
                <span>{p.nombre}</span>
                <span className="font-medium">${p.monto.toLocaleString()} MXN</span>
              </div>
            ))}
          </div>
        </div>

        <Separator />

        {/* Total */}
        <div className="flex justify-between items-center text-lg font-bold">
          <span>Total a Pagar:</span>
          <span className="text-primary text-2xl">${total.toLocaleString()} MXN</span>
        </div>

        <div className="flex justify-between pt-4">
          <Button variant="outline" onClick={onBack} disabled={loading}>
            Atrás
          </Button>
          <Button onClick={onSubmit} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Procesando...
              </>
            ) : (
              "Proceder al Pago"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
