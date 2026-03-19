import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Loader2, Tag } from "lucide-react";

interface PrecioEscalonado {
  id: string;
  nombre: string;
  monto: number;
  fecha_fin: string;
}

interface ResumenInscripcionProps {
  equipo: any;
  participantes: any[];
  pollas: any[];
  torneo: any;
  precioVigente?: PrecioEscalonado | null;
  metodoPago?: "stripe" | "transferencia" | null;
  onBack: () => void;
  onSubmit: () => void;
  loading: boolean;
}

export function ResumenInscripcion({
  equipo,
  participantes,
  pollas,
  torneo,
  precioVigente,
  metodoPago,
  onBack,
  onSubmit,
  loading,
}: ResumenInscripcionProps) {
  const totalPollas = pollas.reduce((sum, p) => sum + p.monto, 0);
  const costoInscripcion = precioVigente?.monto || torneo?.costo_inscripcion || 200000;
  const precioBase = torneo?.costo_inscripcion || 200000;
  const subtotal = costoInscripcion + totalPollas;
  const ahorro = precioVigente ? precioBase - precioVigente.monto : 0;
  
  // Comisión de Stripe: 3.6% + $3 MXN (300 centavos) — siempre mostrar como referencia
  const comisionStripe = Math.round((subtotal * 0.036) + 300);
  const total = subtotal + comisionStripe;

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
          <h3 className="font-semibold mb-2">Desglose de Costos</h3>
          
          {/* Inscripción base o precio especial */}
          <div className="flex justify-between items-center text-sm mb-2 pb-2 border-b">
            <div className="flex items-center gap-2">
              <span className="font-medium">
                {precioVigente ? (
                  <span className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-green-500" />
                    {precioVigente.nombre}
                  </span>
                ) : (
                  "Inscripción Base al Torneo"
                )}
              </span>
              {precioVigente && (
                <Badge variant="secondary" className="text-xs bg-green-100 text-green-700">
                  ¡Precio especial!
                </Badge>
              )}
            </div>
            <div className="text-right">
              <span className="font-medium">${(costoInscripcion / 100).toLocaleString('en-US')} MXN</span>
              {precioVigente && ahorro > 0 && (
                <div className="text-xs text-green-600">
                  Ahorras ${(ahorro / 100).toLocaleString('en-US')} MXN
                </div>
              )}
            </div>
          </div>

          {/* Show original price if using early bird */}
          {precioVigente && ahorro > 0 && (
            <div className="flex justify-between text-xs text-muted-foreground mb-2">
              <span className="line-through">Precio regular: ${(precioBase / 100).toLocaleString('en-US')} MXN</span>
            </div>
          )}

          {/* Pollas */}
          {pollas.length > 0 && (
            <>
              <p className="text-sm text-muted-foreground mb-2">Pollas Seleccionadas:</p>
              <div className="space-y-2">
                {pollas.map((p) => (
                  <div key={p.id} className="flex justify-between text-sm pl-4">
                    <span>{p.nombre}</span>
                    <span className="font-medium">${(p.monto / 100).toLocaleString('en-US')} MXN</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <Separator />

        {/* Subtotal y comisión */}
        {comisionStripe > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Subtotal</span>
              <span className="font-medium">${(subtotal / 100).toLocaleString('en-US')} MXN</span>
            </div>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Comisión por procesamiento (3.6% + $3.00)</span>
              <span>${(comisionStripe / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN</span>
            </div>
          </div>
        )}

        {/* Total */}
        <div className="flex justify-between items-center text-lg font-bold">
          <span>Total a Pagar:</span>
          <span className="text-primary text-2xl">${(total / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} MXN</span>
        </div>

        <p className="text-xs text-muted-foreground text-center">
          * Al pagar con tarjeta se aplicará una comisión por procesamiento (3.6% + $3.00 MXN)
        </p>

        {precioVigente && (
          <div className="bg-green-50 dark:bg-green-950/30 p-3 rounded-lg text-sm text-center">
            <p className="text-green-700 dark:text-green-400">
              ⏰ Precio "{precioVigente.nombre}" válido hasta el{" "}
              {new Date(precioVigente.fecha_fin).toLocaleDateString('es-MX', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </p>
          </div>
        )}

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
              "Continuar"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
