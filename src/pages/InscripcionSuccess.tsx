import { useEffect, useState, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Loader2, Download, CheckCircle2, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import jsPDF from "jspdf";

export default function InscripcionSuccess() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [inscripcion, setInscripcion] = useState<any>(null);
  const [equipo, setEquipo] = useState<any>(null);
  const [torneo, setTorneo] = useState<any>(null);
  const [pollas, setPollas] = useState<any[]>([]);
  const fichaRef = useRef<HTMLDivElement>(null);

  const sessionId = searchParams.get("session_id");
  const inscripcionId = searchParams.get("inscripcion_id");

  useEffect(() => {
    const verificarPago = async () => {
      if (!sessionId || !inscripcionId) {
        toast.error("Parámetros de pago inválidos");
        navigate("/inscripcion");
        return;
      }

      try {
        setLoading(true);

        // Verificar el pago con Stripe
        const { data: verificacionData, error: verificacionError } = await supabase.functions.invoke(
          "verificar-pago",
          {
            body: { sessionId, inscripcionId },
          }
        );

        if (verificacionError) throw verificacionError;

        // Obtener datos de la inscripción
        // IMPORTANTE: evitar .single() porque si RLS aún no permite ver la fila (o no existe)
        // PostgREST devuelve 0 filas y supabase-js lanza: "Cannot coerce the result to a single JSON object".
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

        if (inscripcionError) {
          console.error("Error obteniendo inscripción:", inscripcionError);
          // No sacamos al usuario de la pantalla: permitimos mostrar QR/recibo con el id del URL.
          throw inscripcionError;
        }

        if (!inscripcionData) {
          toast.warning(
            "Pago confirmado, pero aún no podemos cargar los datos de tu inscripción. Intenta recargar en unos segundos."
          );
          setLoading(false);
          return;
        }

        console.log("Datos de inscripción obtenidos:", inscripcionData);

        setInscripcion(inscripcionData);
        setEquipo(inscripcionData.equipo);
        setTorneo(inscripcionData.torneo);
        setPollas(inscripcionData.inscripcion_pollas?.map((ip: any) => ip.polla) || []);

        // Enviar email de confirmación con recibo
        const emailContacto = inscripcionData.equipo?.contacto;
        console.log("Enviando email a:", emailContacto);
        
        if (emailContacto) {
          try {
            const { data: emailData, error: emailError } = await supabase.functions.invoke(
              "enviar-confirmacion-inscripcion",
              {
                body: {
                  inscripcionId,
                  email: emailContacto,
                },
              }
            );

            if (emailError) {
              console.error("Error enviando email:", emailError);
              toast.error("El pago fue exitoso, pero hubo un problema al enviar el recibo por email. Puedes descargarlo aquí.");
            } else {
              console.log("Email enviado exitosamente:", emailData);
              toast.success("¡Recibo enviado a tu correo!");
            }
          } catch (emailErr) {
            console.error("Error invocando función de email:", emailErr);
            toast.error("El pago fue exitoso. Puedes descargar tu recibo aquí.");
          }
        } else {
          console.warn("No se encontró email de contacto");
        }

        toast.success("¡Pago confirmado exitosamente!");
      } catch (error: any) {
        console.error("Error verificando pago:", error);
        toast.error(error.message || "Error al verificar/cargar el pago");
        // No redirigir: deja al usuario ver el QR del recibo (si tiene inscripcionId en el URL)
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
      doc.text("RECIBO DE INSCRIPCIÓN", pageWidth / 2, yPos, { align: "center" });
      
      yPos += 15;
      
      // ID de Inscripción
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(`ID: ${inscripcion.id}`, pageWidth / 2, yPos, { align: "center" });
      
      yPos += 15;
      
      // Datos del Torneo
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("DATOS DEL TORNEO", 20, yPos);
      yPos += 8;
      
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`Torneo: ${torneo.nombre}`, 20, yPos);
      yPos += 6;
      doc.text(`Fechas: ${torneo.fechas}`, 20, yPos);
      yPos += 6;
      doc.text(`Sede: ${torneo.sede}`, 20, yPos);
      
      yPos += 15;
      
      // Datos del Equipo
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("DATOS DEL EQUIPO", 20, yPos);
      yPos += 8;
      
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`Equipo: ${equipo.nombre}`, 20, yPos);
      yPos += 6;
      doc.text(`Capitán: ${equipo.capitan}`, 20, yPos);
      yPos += 6;
      doc.text(`Contacto: ${equipo.contacto}`, 20, yPos);
      yPos += 6;
      doc.text(`Permiso: ${equipo.permiso_num}`, 20, yPos);
      yPos += 6;
      doc.text(`Vigencia: ${new Date(equipo.permiso_vigencia).toLocaleDateString("es-MX")}`, 20, yPos);
      
      yPos += 15;
      
      // Resumen de Pago
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("RESUMEN DE PAGO", 20, yPos);
      yPos += 8;
      
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`Inscripción Base:`, 20, yPos);
      doc.text(`$${(costoInscripcion / 100).toLocaleString()} MXN`, pageWidth - 20, yPos, { align: "right" });
      yPos += 6;
      
      if (pollas.length > 0) {
        doc.text("Pollas Seleccionadas:", 20, yPos);
        yPos += 6;
        
        pollas.forEach((polla) => {
          doc.text(`  • ${polla.nombre}`, 25, yPos);
          doc.text(`$${((polla.monto || 0) / 100).toLocaleString()} MXN`, pageWidth - 20, yPos, { align: "right" });
          yPos += 6;
        });
      }
      
      yPos += 5;
      doc.setDrawColor(0);
      doc.line(20, yPos, pageWidth - 20, yPos);
      yPos += 8;
      
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("TOTAL PAGADO:", 20, yPos);
      doc.text(`$${((costoInscripcion + totalPollas) / 100).toLocaleString()} MXN`, pageWidth - 20, yPos, { align: "right" });
      
      yPos += 15;
      
      // Información de Pago
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`Método de Pago: ${inscripcion.metodo_pago.toUpperCase()}`, 20, yPos);
      yPos += 6;
      doc.text(`Estado: ${inscripcion.estado_pago}`, 20, yPos);
      yPos += 6;
      doc.text(`Referencia: ${inscripcion.referencia || "N/A"}`, 20, yPos);
      yPos += 6;
      doc.text(`Fecha: ${new Date(inscripcion.created_at).toLocaleString("es-MX")}`, 20, yPos);
      
      // Footer
      yPos = doc.internal.pageSize.getHeight() - 20;
      doc.setFontSize(9);
      doc.setFont("helvetica", "italic");
      doc.text("Conserve este recibo como comprobante de pago", pageWidth / 2, yPos, { align: "center" });
      
      // Guardar PDF
      doc.save(`recibo-inscripcion-${equipo.nombre}.pdf`);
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

  // Si no se pudieron cargar datos (por permisos/latencia), aún podemos mostrar el QR usando inscripcionId
  const receiptId = inscripcion?.id || inscripcionId;

  const totalPollas = pollas.reduce((sum, p) => sum + (p.monto || 0), 0);
  const costoInscripcion = torneo?.costo_inscripcion || 200000;

  return (
    <Layout>
      <div className="container mx-auto py-12 space-y-8">
        {/* Confirmación */}
        <div className="text-center space-y-4">
          <CheckCircle2 className="h-16 w-16 text-green-600 mx-auto" />
          <h1 className="text-4xl font-bold">¡Inscripción Exitosa!</h1>
          <p className="text-muted-foreground text-lg">
            Tu pago ha sido procesado correctamente
          </p>
        </div>

        {/* Ficha de Inscripción */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Resumen de Inscripción</CardTitle>
              <Button onClick={descargarReciboPDF} variant="outline" disabled={!inscripcion || !equipo || !torneo}>
                <FileText className="mr-2 h-4 w-4" />
                Descargar Recibo PDF
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div ref={fichaRef} className="space-y-6 p-6 bg-background">
              {/* QR Code */}
              <div className="flex justify-center">
                <div className="p-4 bg-card rounded-lg shadow-sm border">
                  <QRCodeSVG
                    value={`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generar-recibo-pdf?id=${receiptId}`}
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
                <p className="font-mono font-semibold">{receiptId}</p>
              </div>

              <Separator />

              {/* Datos del Equipo */}
              <div>
                <h3 className="font-semibold mb-3 text-lg">Datos del Equipo</h3>
                {!equipo ? (
                  <p className="text-sm text-muted-foreground">
                    No se pudieron cargar aún los datos del equipo. Recarga la página en unos segundos.
                  </p>
                ) : (
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Nombre del Equipo</p>
                    <p className="font-medium">{equipo.nombre}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Capitán</p>
                    <p className="font-medium">{equipo.capitan}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Contacto</p>
                    <p className="font-medium">{equipo.contacto}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Permiso</p>
                    <p className="font-medium">{equipo.permiso_num}</p>
                  </div>
                </div>
                )}
              </div>

              <Separator />

              {/* Datos del Torneo */}
              <div>
                <h3 className="font-semibold mb-3 text-lg">Torneo</h3>
                {!torneo ? (
                  <p className="text-sm text-muted-foreground">
                    No se pudieron cargar aún los datos del torneo. Recarga la página en unos segundos.
                  </p>
                ) : (
                <div className="space-y-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Nombre</p>
                    <p className="font-medium">{torneo.nombre}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Fechas</p>
                    <p className="font-medium">{torneo.fechas}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Sede</p>
                    <p className="font-medium">{torneo.sede}</p>
                  </div>
                </div>
                )}
              </div>

              <Separator />

              {/* Resumen de Pago */}
              <div>
                <h3 className="font-semibold mb-3 text-lg">Resumen de Pago</h3>
                {!torneo ? (
                  <p className="text-sm text-muted-foreground">
                    No se pudo cargar el desglose. Tu recibo (QR) sigue disponible arriba.
                  </p>
                ) : (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Inscripción Base al Torneo</span>
                    <span className="font-medium">
                      ${(costoInscripcion / 100).toLocaleString()} MXN
                    </span>
                  </div>

                  {pollas.length > 0 && (
                    <>
                      <div className="text-sm text-muted-foreground pt-2">
                        Pollas Seleccionadas:
                      </div>
                      {pollas.map((polla) => (
                        <div key={polla.id} className="flex justify-between text-sm pl-4">
                          <span>{polla.nombre}</span>
                          <span className="font-medium">
                            ${((polla.monto || 0) / 100).toLocaleString()} MXN
                          </span>
                        </div>
                      ))}
                    </>
                  )}

                  <Separator className="my-2" />

                  <div className="flex justify-between text-lg font-bold pt-2">
                    <span>Total Pagado</span>
                    <span className="text-primary">
                      ${((costoInscripcion + totalPollas) / 100).toLocaleString()} MXN
                    </span>
                  </div>
                </div>
                )}
              </div>

              {/* Información de Pago */}
              <div className="bg-muted/50 p-4 rounded-lg">
                <h3 className="font-semibold mb-3">Información de Pago</h3>
                {!inscripcion ? (
                  <p className="text-sm text-muted-foreground">
                    No se pudieron cargar aún los datos del pago. Intenta recargar.
                  </p>
                ) : (
                <div className="text-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Método de Pago:</span>
                    <span className="font-medium uppercase">{inscripcion.metodo_pago}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Estado:</span>
                    <span className="font-medium">{inscripcion.estado_pago}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Referencia:</span>
                    <span className="font-medium font-mono text-xs">{inscripcion.referencia || "N/A"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Fecha:</span>
                    <span className="font-medium">
                      {new Date(inscripcion.created_at).toLocaleString("es-MX")}
                    </span>
                  </div>
                </div>
                )}
              </div>

              {/* Información adicional */}
              <div className="bg-muted/50 p-4 rounded-lg">
                <div className="text-sm space-y-2">
                  <div>
                    <p className="font-medium mb-1">📧 Confirmación por Email</p>
                    <p className="text-muted-foreground">
                      {equipo?.contacto ? (
                        <>Hemos enviado una confirmación a <span className="font-medium">{equipo.contacto}</span></>
                      ) : (
                        <>Puedes descargar tu recibo con el QR de arriba.</>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium mb-1">📥 Descarga tu Recibo</p>
                    <p className="text-muted-foreground">
                      Guarda el recibo PDF para presentarlo como comprobante de pago.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Acciones */}
        <div className="flex justify-center gap-4">
          <Button variant="outline" onClick={() => navigate("/")}>
            Volver al Inicio
          </Button>
          <Button onClick={() => navigate("/leaderboard")}>
            Ver Clasificación
          </Button>
        </div>
      </div>
    </Layout>
  );
}
