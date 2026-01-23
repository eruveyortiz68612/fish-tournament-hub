import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Loader2, CheckCircle2, XCircle, FileText, Fish } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import jsPDF from "jspdf";
import { toast } from "sonner";

export default function VerificarInscripcion() {
  const { inscripcionId } = useParams();
  const [loading, setLoading] = useState(true);
  const [inscripcion, setInscripcion] = useState<any>(null);
  const [participantes, setParticipantes] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchInscripcion = async () => {
      if (!inscripcionId) {
        setError("ID de inscripción no válido");
        setLoading(false);
        return;
      }

      try {
        const { data, error: fetchError } = await supabase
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

        if (fetchError) throw fetchError;
        if (!data) throw new Error("Inscripción no encontrada");

        setInscripcion(data);

        // Fetch participantes
        const { data: participantesData } = await supabase
          .from("participantes")
          .select("*")
          .eq("equipo_id", data.equipo_id);

        setParticipantes(participantesData || []);
      } catch (err: any) {
        console.error("Error fetching inscripcion:", err);
        setError("Inscripción no encontrada o ID inválido");
      } finally {
        setLoading(false);
      }
    };

    fetchInscripcion();
  }, [inscripcionId]);

  const descargarReciboPDF = () => {
    if (!inscripcion) return;

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      let yPos = 20;

      const equipo = inscripcion.equipo;
      const torneo = inscripcion.torneo;
      const pollas = inscripcion.inscripcion_pollas?.map((ip: any) => ip.polla) || [];
      const totalPollas = pollas.reduce((sum: number, p: any) => sum + (p.monto || 0), 0);
      const costoInscripcion = torneo?.costo_inscripcion || 200000;

      // Título
      doc.setFontSize(24);
      doc.setFont("helvetica", "bold");
      doc.text("RECIBO DE INSCRIPCIÓN", pageWidth / 2, yPos, { align: "center" });
      
      yPos += 10;
      
      // Estado de pago
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      const estadoText = inscripcion.estado_pago === "PAGADO" ? "✓ PAGADO" : inscripcion.estado_pago;
      doc.text(estadoText, pageWidth / 2, yPos, { align: "center" });
      
      yPos += 10;
      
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
      
      yPos += 12;
      
      // Participantes
      if (participantes.length > 0) {
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.text("PARTICIPANTES", 20, yPos);
        yPos += 8;
        
        doc.setFontSize(11);
        doc.setFont("helvetica", "normal");
        participantes.forEach((p) => {
          doc.text(`• ${p.nombre} (${p.rol_en_equipo})`, 25, yPos);
          yPos += 5;
        });
        
        yPos += 8;
      }
      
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
        
        pollas.forEach((polla: any) => {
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
      toast.success("Recibo PDF descargado");
    } catch (error) {
      console.error("Error generando PDF:", error);
      toast.error("Error al generar el recibo PDF");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Cargando recibo...</p>
        </div>
      </div>
    );
  }

  if (error || !inscripcion) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center space-y-4">
            <XCircle className="h-16 w-16 text-destructive mx-auto" />
            <h2 className="text-2xl font-bold">Inscripción No Encontrada</h2>
            <p className="text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const equipo = inscripcion.equipo;
  const torneo = inscripcion.torneo;
  const pollas = inscripcion.inscripcion_pollas?.map((ip: any) => ip.polla) || [];
  const isPagado = inscripcion.estado_pago === "PAGADO";
  const totalPollas = pollas.reduce((sum: number, p: any) => sum + (p.monto || 0), 0);
  const costoInscripcion = torneo?.costo_inscripcion || 200000;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <div className="bg-primary/10 p-3 rounded-full">
              <Fish className="h-8 w-8 text-primary" />
            </div>
          </div>
          <h1 className="text-2xl font-bold">Recibo de Inscripción</h1>
        </div>

        {/* Main Card */}
        <Card className="shadow-lg">
          <CardHeader className="text-center pb-2">
            <div className="flex justify-center mb-4">
              {isPagado ? (
                <div className="bg-green-100 dark:bg-green-900/30 p-4 rounded-full">
                  <CheckCircle2 className="h-12 w-12 text-green-600" />
                </div>
              ) : (
                <div className="bg-yellow-100 dark:bg-yellow-900/30 p-4 rounded-full">
                  <Loader2 className="h-12 w-12 text-yellow-600" />
                </div>
              )}
            </div>
            <CardTitle className="text-xl">
              {isPagado ? "Pago Confirmado" : "Pago Pendiente"}
            </CardTitle>
            <Badge 
              variant={isPagado ? "default" : "secondary"} 
              className={isPagado ? "bg-green-600" : ""}
            >
              {inscripcion.estado_pago}
            </Badge>
          </CardHeader>
          
          <CardContent className="space-y-6">
            {/* ID */}
            <div className="text-center bg-muted/50 p-3 rounded-lg">
              <p className="text-xs text-muted-foreground">ID de Inscripción</p>
              <p className="font-mono font-semibold text-sm break-all">{inscripcion.id}</p>
            </div>

            <Separator />

            {/* Torneo */}
            <div>
              <h3 className="font-semibold mb-3 text-primary">Torneo</h3>
              <div className="bg-muted/30 p-4 rounded-lg space-y-2 text-sm">
                <p className="font-medium text-lg">{torneo.nombre}</p>
                <p className="text-muted-foreground">📅 {torneo.fechas}</p>
                <p className="text-muted-foreground">📍 {torneo.sede}</p>
              </div>
            </div>

            <Separator />

            {/* Equipo */}
            <div>
              <h3 className="font-semibold mb-3 text-primary">Equipo</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Nombre</p>
                  <p className="font-medium">{equipo.nombre}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Capitán</p>
                  <p className="font-medium">{equipo.capitan}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Contacto</p>
                  <p className="font-medium">{equipo.contacto}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Permiso</p>
                  <p className="font-medium">{equipo.permiso_num}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-muted-foreground text-xs">Vigencia del Permiso</p>
                  <p className="font-medium">
                    {new Date(equipo.permiso_vigencia).toLocaleDateString("es-MX", {
                      year: "numeric",
                      month: "long",
                      day: "numeric"
                    })}
                  </p>
                </div>
              </div>
            </div>

            {/* Participantes */}
            {participantes.length > 0 && (
              <>
                <Separator />
                <div>
                  <h3 className="font-semibold mb-3 text-primary">Participantes</h3>
                  <div className="space-y-2">
                    {participantes.map((p) => (
                      <div key={p.id} className="flex justify-between items-center text-sm bg-muted/30 p-2 rounded">
                        <span className="font-medium">{p.nombre}</span>
                        <Badge variant="outline" className="text-xs">{p.rol_en_equipo}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Pollas */}
            {pollas.length > 0 && (
              <>
                <Separator />
                <div>
                  <h3 className="font-semibold mb-3 text-primary">Pollas Inscritas</h3>
                  <div className="space-y-2">
                    {pollas.map((polla: any) => (
                      <div key={polla.id} className="flex justify-between items-center text-sm">
                        <span>{polla.nombre}</span>
                    <span className="font-medium">${((polla.monto || 0) / 100).toLocaleString()} MXN</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            <Separator />

            {/* Resumen de Pago */}
            <div className="bg-primary/5 p-4 rounded-lg">
              <h3 className="font-semibold mb-3">Resumen de Pago</h3>
              <div className="text-sm space-y-2">
                <div className="flex justify-between">
                  <span>Inscripción Base</span>
                  <span>${(costoInscripcion / 100).toLocaleString()} MXN</span>
                </div>
                {pollas.length > 0 && (
                  <div className="flex justify-between">
                    <span>Pollas ({pollas.length})</span>
                    <span>${(totalPollas / 100).toLocaleString()} MXN</span>
                  </div>
                )}
                <Separator className="my-2" />
                <div className="flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span className="text-primary">
                    ${((costoInscripcion + totalPollas) / 100).toLocaleString()} MXN
                  </span>
                </div>
              </div>
            </div>

            {/* Info de Pago */}
            <div className="bg-muted/50 p-4 rounded-lg text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Método:</span>
                <span className="font-medium uppercase">{inscripcion.metodo_pago}</span>
              </div>
              {inscripcion.referencia && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Referencia:</span>
                  <span className="font-mono text-xs">{inscripcion.referencia}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fecha:</span>
                <span>
                  {new Date(inscripcion.created_at).toLocaleString("es-MX", {
                    dateStyle: "medium",
                    timeStyle: "short"
                  })}
                </span>
              </div>
            </div>

            {/* Descargar PDF */}
            <Button onClick={descargarReciboPDF} className="w-full" size="lg">
              <FileText className="mr-2 h-5 w-5" />
              Descargar Recibo PDF
            </Button>
          </CardContent>
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          Conserve este recibo como comprobante de pago
        </p>
      </div>
    </div>
  );
}
