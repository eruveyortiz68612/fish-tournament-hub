import { useEffect, useState, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Loader2, Download, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import html2canvas from "html2canvas";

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
          .single();

        if (inscripcionError) throw inscripcionError;

        setInscripcion(inscripcionData);
        setEquipo(inscripcionData.equipo);
        setTorneo(inscripcionData.torneo);
        setPollas(inscripcionData.inscripcion_pollas?.map((ip: any) => ip.polla) || []);

        // Enviar email de confirmación (sin esperar para no bloquear la UI)
        supabase.functions.invoke("enviar-confirmacion-inscripcion", {
          body: {
            inscripcionId,
            email: inscripcionData.equipo.contacto,
            equipoNombre: inscripcionData.equipo.nombre,
            torneoNombre: inscripcionData.torneo.nombre,
          },
        }).catch((error) => {
          console.error("Error enviando email:", error);
          // No mostramos error al usuario porque el pago ya fue exitoso
        });

        toast.success("¡Pago confirmado exitosamente!");
      } catch (error: any) {
        console.error("Error verificando pago:", error);
        toast.error(error.message || "Error al verificar el pago");
        navigate("/inscripcion");
      } finally {
        setLoading(false);
      }
    };

    verificarPago();
  }, [sessionId, inscripcionId, navigate]);

  const descargarFicha = async () => {
    if (!fichaRef.current) return;

    try {
      const canvas = await html2canvas(fichaRef.current, {
        backgroundColor: "#ffffff",
        scale: 2,
      });

      const link = document.createElement("a");
      link.download = `ficha-inscripcion-${equipo.nombre}.png`;
      link.href = canvas.toDataURL();
      link.click();

      toast.success("Ficha descargada exitosamente");
    } catch (error) {
      console.error("Error descargando ficha:", error);
      toast.error("Error al descargar la ficha");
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

  if (!inscripcion) {
    return null;
  }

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
              <CardTitle>Ficha de Inscripción</CardTitle>
              <Button onClick={descargarFicha} variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Descargar Ficha
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div ref={fichaRef} className="space-y-6 p-6 bg-background">
              {/* QR Code */}
              <div className="flex justify-center">
                <div className="p-4 bg-white rounded-lg shadow-sm">
                  <QRCodeSVG
                    value={inscripcion.id}
                    size={200}
                    level="H"
                    includeMargin
                  />
                </div>
              </div>

              {/* ID de Inscripción */}
              <div className="text-center">
                <p className="text-sm text-muted-foreground">ID de Inscripción</p>
                <p className="font-mono font-semibold">{inscripcion.id}</p>
              </div>

              <Separator />

              {/* Datos del Equipo */}
              <div>
                <h3 className="font-semibold mb-3 text-lg">Datos del Equipo</h3>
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
              </div>

              <Separator />

              {/* Datos del Torneo */}
              <div>
                <h3 className="font-semibold mb-3 text-lg">Torneo</h3>
                <div className="space-y-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Nombre</p>
                    <p className="font-medium">{torneo.nombre}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-muted-foreground">Fecha Inicio</p>
                      <p className="font-medium">
                        {new Date(torneo.fecha_inicio).toLocaleDateString("es-MX")}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Fecha Fin</p>
                      <p className="font-medium">
                        {new Date(torneo.fecha_fin).toLocaleDateString("es-MX")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Resumen de Pago */}
              <div>
                <h3 className="font-semibold mb-3 text-lg">Resumen de Pago</h3>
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
                            ${polla.monto.toLocaleString()} MXN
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
              </div>

              {/* Información adicional */}
              <div className="bg-muted/50 p-4 rounded-lg">
                <div className="text-sm space-y-2">
                  <div>
                    <p className="font-medium mb-1">📧 Confirmación por Email</p>
                    <p className="text-muted-foreground">
                      Hemos enviado una confirmación a <span className="font-medium">{equipo.contacto}</span>
                    </p>
                  </div>
                  <div>
                    <p className="font-medium mb-1">📥 Descarga tu Ficha</p>
                    <p className="text-muted-foreground">
                      Guarda esta ficha para presentarla el día del torneo usando el botón de arriba.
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
