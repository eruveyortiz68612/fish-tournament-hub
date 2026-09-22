import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Loader2, CheckCircle2, FileText, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { trackInvoke } from "@/lib/telemetry";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";

export default function UpgradeSuccess() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [inscripcion, setInscripcion] = useState<any>(null);
  const [equipo, setEquipo] = useState<any>(null);
  const [torneo, setTorneo] = useState<any>(null);
  const [pollasAgregadas, setPollasAgregadas] = useState<any[]>([]);
  const [totalPago, setTotalPago] = useState(0);

  const sessionId = searchParams.get("session_id");
  const inscripcionId = searchParams.get("inscripcion_id");

  useEffect(() => {
    const verificarPago = async () => {
      if (!sessionId || !inscripcionId) {
        toast.error("Parámetros de pago inválidos");
        navigate("/mi-equipo");
        return;
      }

      try {
        setLoading(true);

        // Verificar el pago con Stripe y obtener datos de las pollas agregadas
        const { data: verificacionData, error: verificacionError } = await trackInvoke(
          "verificar-upgrade-pago",
          () => supabase.functions.invoke("verificar-upgrade-pago", { body: { sessionId } }),
          { area: "dinero" },
        );

        if (verificacionError) throw verificacionError;

        if (!verificacionData?.success) {
          toast.error(verificacionData?.error || "Error al verificar el pago");
          navigate("/mi-equipo");
          return;
        }

        // Obtener las pollas agregadas y total del response de verificación
        const pollasFromVerification = verificacionData.pollasAgregadas || [];
        const totalFromVerification = verificacionData.totalPagado || 0;
        
        setPollasAgregadas(pollasFromVerification);
        setTotalPago(totalFromVerification);

        // Obtener datos de la inscripción para equipo y torneo
        const { data: inscripcionData, error: inscripcionError } = await supabase
          .from("inscripciones")
          .select(`
            *,
            equipo:equipos(*),
            torneo:torneos(*)
          `)
          .eq("id", inscripcionId)
          .maybeSingle();

        if (inscripcionError || !inscripcionData) {
          console.error("Error obteniendo inscripción:", inscripcionError);
          toast.success("¡Pago confirmado! Pollas agregadas exitosamente.");
          setLoading(false);
          return;
        }

        setInscripcion(inscripcionData);
        setEquipo(inscripcionData.equipo);
        setTorneo(inscripcionData.torneo);

        toast.success("¡Pago confirmado exitosamente!");
      } catch (error: any) {
        console.error("Error verificando pago:", error);
        toast.error(error.message || "Error al verificar el pago");
      } finally {
        setLoading(false);
      }
    };

    verificarPago();
  }, [sessionId, inscripcionId, navigate]);

  const receiptId = inscripcion?.id || inscripcionId;

  // Generar URL del recibo PDF
  const getReciboPdfUrl = () => {
    if (!receiptId || pollasAgregadas.length === 0) return null;
    
    const pollaIds = pollasAgregadas.filter(p => p?.id).map(p => p.id);
    const params = new URLSearchParams({
      inscripcion_id: receiptId,
      polla_ids: encodeURIComponent(JSON.stringify(pollaIds)),
      total: String(totalPago),
      fecha: new Date().toISOString()
    });
    
    return `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generar-recibo-pollas-pdf?${params.toString()}`;
  };

  const reciboPdfUrl = getReciboPdfUrl();

  const descargarReciboPDF = async () => {
    if (!reciboPdfUrl) {
      toast.error("No hay datos para generar el recibo");
      return;
    }

    try {
      // Evita navegación a supabase.co (algunos adblockers la bloquean) descargando como archivo.
      const res = await fetch(reciboPdfUrl, {
        method: "GET",
        headers: { Accept: "application/pdf" },
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `Error descargando PDF (${res.status})`);
      }

      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);

      const filename = `recibo-pollas-${receiptId || "upgrade"}.pdf`;
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = filename;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err: any) {
      console.error("Error descargando recibo PDF:", err);
      toast.error(
        "No se pudo descargar el PDF (posible bloqueador). Intenta desactivar el adblock para este sitio y vuelve a intentar."
      );
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="container mx-auto py-12 flex items-center justify-center min-h-[60vh]">
          <div className="text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
            <p className="text-muted-foreground">Verificando pago...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto py-12 space-y-8 max-w-2xl">
        {/* Confirmación */}
        <div className="text-center space-y-4">
          <CheckCircle2 className="h-16 w-16 text-green-600 mx-auto" />
          <h1 className="text-4xl font-bold">¡Pollas Agregadas!</h1>
          <p className="text-muted-foreground text-lg">
            Tu pago ha sido procesado correctamente
          </p>
        </div>

        {/* Ficha / Recibo */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Recibo de Pollas</CardTitle>
              <Button onClick={descargarReciboPDF} variant="outline" disabled={!reciboPdfUrl}>
                <FileText className="mr-2 h-4 w-4" />
                Descargar PDF
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* QR Code - apunta al PDF del recibo */}
            <div className="flex justify-center">
              <div className="p-4 bg-card rounded-lg shadow-sm border">
                <QRCodeSVG
                  value={reciboPdfUrl || ""}
                  size={200}
                  level="H"
                  includeMargin
                  bgColor="#FFFFFF"
                  fgColor="#000000"
                />
              </div>
            </div>

            {/* ID de Inscripción */}
            <div className="text-center">
              <p className="text-sm text-muted-foreground">ID de Inscripción</p>
              <p className="font-mono font-semibold text-sm">{receiptId}</p>
            </div>

            <Separator />

            {/* Datos del Equipo */}
            {equipo && (
              <div>
                <h3 className="font-semibold mb-3">Datos del Equipo</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Equipo</p>
                    <p className="font-medium">{equipo.nombre}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Capitán</p>
                    <p className="font-medium">{equipo.capitan}</p>
                  </div>
                </div>
              </div>
            )}

            <Separator />

            {/* Pollas Pagadas */}
            <div>
              <h3 className="font-semibold mb-3">Pollas Pagadas</h3>
              <div className="space-y-2">
                {pollasAgregadas.map((polla) => polla && (
                  <div key={polla.id} className="flex justify-between text-sm">
                    <span>{polla.nombre}</span>
                    <span className="font-medium">
                      ${(polla.monto / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })} MXN
                    </span>
                  </div>
                ))}

                <Separator className="my-2" />

                <div className="flex justify-between text-lg font-bold pt-2">
                  <span>Total Pagado</span>
                  <span className="text-primary">
                    ${(totalPago / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })} MXN
                  </span>
                </div>
              </div>
            </div>

            {/* Información de Pago */}
            <div className="bg-muted/50 p-4 rounded-lg">
              <h3 className="font-semibold mb-3">Información de Pago</h3>
              <div className="text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Método de Pago:</span>
                  <span className="font-medium">STRIPE</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Estado:</span>
                  <span className="font-medium text-green-600">PAGADO</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Fecha:</span>
                  <span className="font-medium">
                    {new Date().toLocaleString("es-MX")}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Botón para ir a Mi Equipo */}
        <div className="flex justify-center">
          <Button onClick={() => navigate("/mi-equipo")} size="lg">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Ir a Mi Equipo
          </Button>
        </div>
      </div>
    </Layout>
  );
}