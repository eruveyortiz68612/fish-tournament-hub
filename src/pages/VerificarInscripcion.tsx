import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Loader2, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export default function VerificarInscripcion() {
  const { inscripcionId } = useParams();
  const [loading, setLoading] = useState(true);
  const [inscripcion, setInscripcion] = useState<any>(null);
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
      } catch (err: any) {
        console.error("Error fetching inscripcion:", err);
        setError("Inscripción no encontrada o ID inválido");
      } finally {
        setLoading(false);
      }
    };

    fetchInscripcion();
  }, [inscripcionId]);

  if (loading) {
    return (
      <Layout>
        <div className="container mx-auto py-12 flex items-center justify-center min-h-[60vh]">
          <div className="text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
            <p className="text-muted-foreground">Verificando inscripción...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (error || !inscripcion) {
    return (
      <Layout>
        <div className="container mx-auto py-12 flex items-center justify-center min-h-[60vh]">
          <Card className="max-w-md w-full">
            <CardContent className="pt-6 text-center space-y-4">
              <XCircle className="h-16 w-16 text-destructive mx-auto" />
              <h2 className="text-2xl font-bold">Inscripción No Encontrada</h2>
              <p className="text-muted-foreground">{error}</p>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  const equipo = inscripcion.equipo;
  const torneo = inscripcion.torneo;
  const pollas = inscripcion.inscripcion_pollas?.map((ip: any) => ip.polla) || [];
  const isPagado = inscripcion.estado_pago === "PAGADO";

  return (
    <Layout>
      <div className="container mx-auto py-12 max-w-2xl">
        <Card>
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              {isPagado ? (
                <CheckCircle2 className="h-16 w-16 text-green-600" />
              ) : (
                <AlertCircle className="h-16 w-16 text-yellow-600" />
              )}
            </div>
            <CardTitle className="text-2xl">
              {isPagado ? "Inscripción Verificada" : "Inscripción Pendiente"}
            </CardTitle>
            <Badge variant={isPagado ? "default" : "secondary"} className="mt-2">
              {inscripcion.estado_pago}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* ID */}
            <div className="text-center bg-muted/50 p-3 rounded-lg">
              <p className="text-sm text-muted-foreground">ID de Inscripción</p>
              <p className="font-mono font-semibold text-sm">{inscripcion.id}</p>
            </div>

            <Separator />

            {/* Equipo */}
            <div>
              <h3 className="font-semibold mb-3">Equipo</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Nombre</p>
                  <p className="font-medium">{equipo.nombre}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Capitán</p>
                  <p className="font-medium">{equipo.capitan}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Permiso</p>
                  <p className="font-medium">{equipo.permiso_num}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Vigencia</p>
                  <p className="font-medium">
                    {new Date(equipo.permiso_vigencia).toLocaleDateString("es-MX")}
                  </p>
                </div>
              </div>
            </div>

            <Separator />

            {/* Torneo */}
            <div>
              <h3 className="font-semibold mb-3">Torneo</h3>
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
            </div>

            {pollas.length > 0 && (
              <>
                <Separator />
                <div>
                  <h3 className="font-semibold mb-3">Pollas Inscritas</h3>
                  <div className="flex flex-wrap gap-2">
                    {pollas.map((polla: any) => (
                      <Badge key={polla.id} variant="outline">
                        {polla.nombre}
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}

            <Separator />

            {/* Pago */}
            <div className="bg-muted/50 p-4 rounded-lg">
              <h3 className="font-semibold mb-3">Información de Pago</h3>
              <div className="text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total:</span>
                  <span className="font-medium">
                    ${(inscripcion.total / 100).toLocaleString()} MXN
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Método:</span>
                  <span className="font-medium uppercase">{inscripcion.metodo_pago}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Fecha:</span>
                  <span className="font-medium">
                    {new Date(inscripcion.created_at).toLocaleString("es-MX")}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
