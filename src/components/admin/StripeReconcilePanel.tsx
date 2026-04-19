import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ReconcileSummary {
  total: number;
  reconciliadas: number;
  no_pagadas: number;
  errores: number;
  detalles: Array<{
    inscripcion_id: string;
    equipo?: string;
    estado: string;
    payment_intent?: string;
    monto?: number;
    error?: string;
  }>;
}

export function StripeReconcilePanel() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ReconcileSummary | null>(null);

  const handleReconcile = async () => {
    setLoading(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke<ReconcileSummary>(
        "stripe-reconciliar-pendientes",
        { body: {} }
      );
      if (error) throw error;
      if (!data) throw new Error("Sin respuesta de la función");

      setResult(data);
      if (data.reconciliadas > 0) {
        toast.success(`${data.reconciliadas} inscripción(es) reconciliada(s)`);
      } else if (data.total === 0) {
        toast.info("No hay inscripciones Stripe pendientes");
      } else {
        toast.info("Sin pagos confirmados en Stripe para reconciliar");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error desconocido";
      toast.error(`Error: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw className="h-5 w-5" />
          Reconciliación de Pagos Stripe
        </CardTitle>
        <CardDescription>
          Busca pagos completados en Stripe que quedaron pendientes en el sistema
          (por ejemplo, si el usuario cerró el navegador después de pagar).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button onClick={handleReconcile} disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Reconciliando...
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4 mr-2" />
              Reconciliar pagos pendientes
            </>
          )}
        </Button>

        {result && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="rounded-md border p-3">
                <div className="text-muted-foreground text-xs">Total revisadas</div>
                <div className="text-2xl font-semibold">{result.total}</div>
              </div>
              <div className="rounded-md border p-3 border-success/40">
                <div className="text-muted-foreground text-xs">Reconciliadas</div>
                <div className="text-2xl font-semibold text-success">{result.reconciliadas}</div>
              </div>
              <div className="rounded-md border p-3">
                <div className="text-muted-foreground text-xs">Sin pago en Stripe</div>
                <div className="text-2xl font-semibold">{result.no_pagadas}</div>
              </div>
              <div className="rounded-md border p-3 border-destructive/40">
                <div className="text-muted-foreground text-xs">Errores</div>
                <div className="text-2xl font-semibold text-destructive">{result.errores}</div>
              </div>
            </div>

            {result.detalles.length > 0 && (
              <div className="border rounded-md divide-y max-h-64 overflow-y-auto">
                {result.detalles.map((d) => (
                  <div key={d.inscripcion_id} className="p-3 text-sm flex items-start gap-2">
                    {d.estado === "reconciliada" ? (
                      <CheckCircle2 className="h-4 w-4 text-success mt-0.5 shrink-0" />
                    ) : d.estado === "error" ? (
                      <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                    )}
                    <div className="flex-1">
                      <div className="font-medium">{d.equipo || d.inscripcion_id}</div>
                      <div className="text-xs text-muted-foreground">
                        {d.estado === "reconciliada" && `Pagado: $${((d.monto || 0) / 100).toLocaleString()} · ${d.payment_intent}`}
                        {d.estado === "sin_pago_en_stripe" && "No se encontró pago confirmado en Stripe"}
                        {d.estado === "error" && d.error}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
