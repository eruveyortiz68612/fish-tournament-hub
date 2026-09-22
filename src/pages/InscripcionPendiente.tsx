import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clock, Home, Users, CreditCard, Loader2, ExternalLink, Building2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { trackInvoke, trackEvent } from "@/lib/telemetry";
import { toast } from "sonner";
import { CambiarATransferencia } from "@/components/inscripcion/CambiarATransferencia";

export default function InscripcionPendiente() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inscripcionId = searchParams.get("inscripcion_id");
  const isStripePending = searchParams.get("metodo") === "stripe";
  const [loading, setLoading] = useState(false);
  const [inscripcion, setInscripcion] = useState<any>(null);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const [modoTransferencia, setModoTransferencia] = useState(false);

  // El total guardado incluye la comisión de tarjeta; la revertimos para transferencia
  const subtotalSinComision = inscripcion
    ? Math.max(0, Math.round(inscripcion.total * 0.95824 - 348))
    : 0;

  useEffect(() => {
    if (inscripcionId) {
      loadInscripcion();
    }
  }, [inscripcionId]);

  const loadInscripcion = async () => {
    if (!inscripcionId) return;
    const { data } = await supabase
      .from("inscripciones")
      .select("id, total, metodo_pago, estado_pago, equipo_id, torneo_id")
      .eq("id", inscripcionId)
      .maybeSingle();
    if (data) setInscripcion(data);
  };

  const handleReopenPayment = async () => {
    if (!inscripcionId) return;
    setLoading(true);
    setFallbackUrl(null);
    try {
      // Reconstruir line_items mínimos a partir de la inscripción y pollas
      const { data: insc } = await supabase
        .from("inscripciones")
        .select("id, total, torneo_id, equipo_id, torneos(nombre)")
        .eq("id", inscripcionId)
        .single();

      if (!insc) throw new Error("Inscripción no encontrada");

      // Para reintento simplificado: un solo line_item con el total bruto.
      // El edge function reusará la session existente si la hay.
      const lineItems = [
        {
          price_data: {
            currency: "mxn",
            product_data: { name: `Inscripción ${(insc as any).torneos?.nombre || ""}` },
            unit_amount: insc.total,
          },
          quantity: 1,
        },
      ];

      trackEvent("pago_intento", { area: "inscripcion", detalle: { inscripcion_id: insc.id, origen: "pendiente" } });
      const { data: checkoutData, error } = await trackInvoke(
        "create-checkout",
        () => supabase.functions.invoke("create-checkout", {
          body: { inscripcionId: insc.id, line_items: lineItems },
        }),
        { area: "inscripcion", detalle: { inscripcion_id: insc.id, origen: "pendiente" } },
      );

      if (error) throw error;
      if (!checkoutData?.url) throw new Error("No se recibió URL de pago");

      const win = window.open(checkoutData.url, "_blank");
      // Detectar popup bloqueado tras un breve delay
      setTimeout(() => {
        if (!win || win.closed || typeof win.closed === "undefined") {
          setFallbackUrl(checkoutData.url);
          trackEvent("pago_ventana_bloqueada", { area: "inscripcion", nivel: "warn" });
          toast.warning("Tu navegador bloqueó la ventana. Usa el botón de abajo.");
        } else {
          toast.success("Página de pago abierta");
        }
      }, 600);
    } catch (e: any) {
      console.error(e);
      toast.error("No se pudo reabrir el pago: " + (e?.message || "error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="container py-12">
        <div className="max-w-2xl mx-auto">
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center mb-4">
                <Clock className="h-8 w-8 text-amber-500" />
              </div>
              <CardTitle className="text-2xl">
                {isStripePending ? "Esperando confirmación de pago" : "Inscripción en Revisión"}
              </CardTitle>
              <CardDescription className="text-base">
                {isStripePending
                  ? "Acabamos de abrir Stripe en otra pestaña. Completa el pago ahí; tu inscripción se confirmará automáticamente."
                  : "Tu comprobante de pago ha sido enviado y está siendo revisado por el equipo de finanzas."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {isStripePending && !modoTransferencia && (
                <div className="space-y-3">
                  <Button
                    className="w-full"
                    onClick={handleReopenPayment}
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Generando link…
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-4 w-4 mr-2" />
                        Volver a abrir página de pago
                      </>
                    )}
                  </Button>

                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() => setModoTransferencia(true)}
                    disabled={loading || !inscripcion}
                  >
                    <Building2 className="h-4 w-4 mr-2" />
                    Pagar por transferencia
                  </Button>

                  {fallbackUrl && (
                    <a
                      href={fallbackUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      <Button variant="outline" className="w-full">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Abrir pago manualmente (popup bloqueado)
                      </Button>
                    </a>
                  )}

                  <p className="text-xs text-muted-foreground text-center">
                    Si cerraste la ventana de Stripe sin pagar, usa el botón de arriba para volver a abrirla, o cambia a transferencia.
                  </p>
                </div>
              )}

              {modoTransferencia && inscripcion && (
                <CambiarATransferencia
                  inscripcionId={inscripcion.id}
                  nuevoTotal={subtotalSinComision}
                  onBack={() => setModoTransferencia(false)}
                  onSuccess={() => navigate("/mi-equipo")}
                />
              )}

              <div className="bg-muted/50 p-4 rounded-lg space-y-3">
                <h3 className="font-semibold">¿Qué sigue?</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="bg-primary/20 text-primary rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">1</span>
                    <span>
                      {isStripePending
                        ? "Completa el pago en la página de Stripe."
                        : "El equipo de finanzas revisará tu comprobante de pago."}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="bg-primary/20 text-primary rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">2</span>
                    <span>Recibirás un email de confirmación cuando tu inscripción quede pagada.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="bg-primary/20 text-primary rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">3</span>
                    <span>Una vez confirmada, podrás acceder a todas las funciones del torneo.</span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => navigate("/")}
                >
                  <Home className="h-4 w-4 mr-2" />
                  Volver al Inicio
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => navigate("/mi-equipo")}
                >
                  <Users className="h-4 w-4 mr-2" />
                  Ver Mi Equipo
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
