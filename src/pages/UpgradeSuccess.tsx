import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Loader2, CheckCircle2, FileText, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import jsPDF from "jspdf";

export default function UpgradeSuccess() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [inscripcion, setInscripcion] = useState<any>(null);
  const [equipo, setEquipo] = useState<any>(null);
  const [torneo, setTorneo] = useState<any>(null);
  const [pollasAgregadas, setPollasAgregadas] = useState<any[]>([]);
  const [allPollas, setAllPollas] = useState<any[]>([]);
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

        // Verificar el pago con Stripe
        const { data: verificacionData, error: verificacionError } = await supabase.functions.invoke(
          "verificar-upgrade-pago",
          {
            body: { sessionId },
          }
        );

        if (verificacionError) throw verificacionError;

        if (!verificacionData?.success) {
          toast.error(verificacionData?.error || "Error al verificar el pago");
          navigate("/mi-equipo");
          return;
        }

        // Obtener datos de la inscripción
        const { data: inscripcionData, error: inscripcionError } = await supabase
          .from("inscripciones")
          .select(`
            *,
            equipo:equipos(*),
            torneo:torneos(*),
            inscripcion_pollas(
              *,
              polla:pollas(*)
            )
          `)
          .eq("id", inscripcionId)
          .maybeSingle();

        if (inscripcionError || !inscripcionData) {
          console.error("Error obteniendo inscripción:", inscripcionError);
          toast.warning("Pago confirmado. Puedes ver tus pollas en Mi Equipo.");
          setLoading(false);
          return;
        }

        setInscripcion(inscripcionData);
        setEquipo(inscripcionData.equipo);
        setTorneo(inscripcionData.torneo);
        
        // Get all pollas for this inscription
        const todasPollas = inscripcionData.inscripcion_pollas?.map((ip: any) => ip.polla) || [];
        setAllPollas(todasPollas);

        // Calculate the upgrade amount (the new pollas just added)
        // We'll show only the recently added pollas based on created_at
        const recentPollas = inscripcionData.inscripcion_pollas
          ?.filter((ip: any) => {
            const createdAt = new Date(ip.created_at);
            const now = new Date();
            // Pollas created in the last 5 minutes
            return (now.getTime() - createdAt.getTime()) < 5 * 60 * 1000;
          })
          .map((ip: any) => ip.polla) || [];
        
        setPollasAgregadas(recentPollas.length > 0 ? recentPollas : todasPollas);
        
        // Calculate total of recently added pollas
        const total = recentPollas.length > 0 
          ? recentPollas.reduce((sum: number, p: any) => sum + (p?.monto || 0), 0)
          : todasPollas.reduce((sum: number, p: any) => sum + (p?.monto || 0), 0);
        setTotalPago(total);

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

  const descargarReciboPDF = () => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      let yPos = 20;

      // Título
      doc.setFontSize(24);
      doc.setFont("helvetica", "bold");
      doc.text("RECIBO DE POLLAS", pageWidth / 2, yPos, { align: "center" });
      
      yPos += 15;
      
      // ID de Inscripción
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(`ID Inscripcion: ${inscripcion?.id}`, pageWidth / 2, yPos, { align: "center" });
      
      yPos += 15;
      
      // Datos del Torneo
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("DATOS DEL TORNEO", 20, yPos);
      yPos += 8;
      
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`Torneo: ${torneo?.nombre || "N/A"}`, 20, yPos);
      yPos += 6;
      doc.text(`Fechas: ${torneo?.fechas || "N/A"}`, 20, yPos);
      yPos += 6;
      doc.text(`Sede: ${torneo?.sede || "N/A"}`, 20, yPos);
      
      yPos += 15;
      
      // Datos del Equipo
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("DATOS DEL EQUIPO", 20, yPos);
      yPos += 8;
      
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`Equipo: ${equipo?.nombre || "N/A"}`, 20, yPos);
      yPos += 6;
      doc.text(`Capitan: ${equipo?.capitan || "N/A"}`, 20, yPos);
      yPos += 6;
      doc.text(`Contacto: ${equipo?.contacto || "N/A"}`, 20, yPos);
      
      yPos += 15;
      
      // Pollas Agregadas
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("POLLAS PAGADAS", 20, yPos);
      yPos += 8;
      
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      
      pollasAgregadas.forEach((polla) => {
        if (polla) {
          doc.text(`- ${polla.nombre}`, 25, yPos);
          doc.text(`$${((polla.monto || 0) / 100).toLocaleString()} MXN`, pageWidth - 20, yPos, { align: "right" });
          yPos += 6;
        }
      });
      
      yPos += 5;
      doc.setDrawColor(0);
      doc.line(20, yPos, pageWidth - 20, yPos);
      yPos += 8;
      
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("TOTAL PAGADO:", 20, yPos);
      doc.text(`$${(totalPago / 100).toLocaleString()} MXN`, pageWidth - 20, yPos, { align: "right" });
      
      yPos += 15;
      
      // Información de Pago
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`Metodo de Pago: STRIPE`, 20, yPos);
      yPos += 6;
      doc.text(`Estado: PAGADO`, 20, yPos);
      yPos += 6;
      doc.text(`Fecha: ${new Date().toLocaleString("es-MX")}`, 20, yPos);
      
      // Footer
      yPos = doc.internal.pageSize.getHeight() - 20;
      doc.setFontSize(9);
      doc.setFont("helvetica", "italic");
      doc.text("Conserve este recibo como comprobante de pago", pageWidth / 2, yPos, { align: "center" });
      
      // Guardar PDF
      doc.save(`recibo-pollas-${equipo?.nombre || "upgrade"}.pdf`);
      toast.success("Recibo PDF descargado exitosamente");
    } catch (error) {
      console.error("Error generando PDF:", error);
      toast.error("Error al generar el recibo PDF");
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

  const receiptId = inscripcion?.id || inscripcionId;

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
              <Button onClick={descargarReciboPDF} variant="outline" disabled={!inscripcion}>
                <FileText className="mr-2 h-4 w-4" />
                Descargar PDF
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* QR Code */}
            <div className="flex justify-center">
              <div className="p-4 bg-card rounded-lg shadow-sm border">
                <QRCodeSVG
                  value={`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generar-recibo-pdf?id=${receiptId}`}
                  size={180}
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
                      ${((polla.monto || 0) / 100).toLocaleString()} MXN
                    </span>
                  </div>
                ))}

                <Separator className="my-2" />

                <div className="flex justify-between text-lg font-bold pt-2">
                  <span>Total Pagado</span>
                  <span className="text-primary">
                    ${(totalPago / 100).toLocaleString()} MXN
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