import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Check, X, Eye, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { SignedImage } from "@/components/SignedImage";

interface InscripcionPendiente {
  id: string;
  total: number;
  created_at: string;
  ficha_url: string | null;
  estado_pago: string;
  equipo: {
    id: string;
    nombre: string;
    capitan: string;
    email: string;
    contacto: string;
  };
  torneo: {
    id: string;
    nombre: string;
  };
}

export function InscripcionesPendientes() {
  const [inscripciones, setInscripciones] = useState<InscripcionPendiente[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [viewingComprobante, setViewingComprobante] = useState<string | null>(null);
  const [rejectDialog, setRejectDialog] = useState<{ open: boolean; inscripcionId: string }>({
    open: false,
    inscripcionId: "",
  });
  const [motivoRechazo, setMotivoRechazo] = useState("");

  useEffect(() => {
    fetchInscripciones();
  }, []);

  const fetchInscripciones = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("inscripciones")
        .select(`
          id,
          total,
          created_at,
          ficha_url,
          estado_pago,
          equipo:equipos (
            id,
            nombre,
            capitan,
            email,
            contacto
          ),
          torneo:torneos (
            id,
            nombre
          )
        `)
        .eq("estado_pago", "EN_REVISION")
        .eq("metodo_pago", "transferencia")
        .order("created_at", { ascending: true });

      if (error) throw error;
      setInscripciones((data as any) || []);
    } catch (error: any) {
      console.error("Error fetching inscripciones:", error);
      toast.error("Error al cargar inscripciones pendientes");
    } finally {
      setLoading(false);
    }
  };

  const handleAprobar = async (inscripcionId: string) => {
    setProcessing(inscripcionId);
    try {
      const { error } = await supabase
        .from("inscripciones")
        .update({ estado_pago: "PAGADO" })
        .eq("id", inscripcionId);

      if (error) throw error;

      // Get inscription details to send notification
      const inscripcion = inscripciones.find((i) => i.id === inscripcionId);
      if (inscripcion?.equipo?.email) {
        // Send confirmation email
        try {
          await supabase.functions.invoke("enviar-confirmacion-inscripcion", {
            body: {
              email: inscripcion.equipo.email,
              equipoNombre: inscripcion.equipo.nombre,
              torneoNombre: inscripcion.torneo.nombre,
              inscripcionId: inscripcionId,
            },
          });
        } catch (emailError) {
          console.error("Error sending confirmation email:", emailError);
        }
      }

      toast.success("Inscripción aprobada exitosamente");
      fetchInscripciones();
    } catch (error: any) {
      console.error("Error approving inscription:", error);
      toast.error("Error al aprobar la inscripción");
    } finally {
      setProcessing(null);
    }
  };

  const handleRechazar = async () => {
    if (!motivoRechazo.trim()) {
      toast.error("Debes indicar el motivo del rechazo");
      return;
    }

    setProcessing(rejectDialog.inscripcionId);
    try {
      const { error } = await supabase
        .from("inscripciones")
        .update({ 
          estado_pago: "RECHAZADO",
          referencia: motivoRechazo
        })
        .eq("id", rejectDialog.inscripcionId);

      if (error) throw error;

      toast.success("Inscripción rechazada");
      setRejectDialog({ open: false, inscripcionId: "" });
      setMotivoRechazo("");
      fetchInscripciones();
    } catch (error: any) {
      console.error("Error rejecting inscription:", error);
      toast.error("Error al rechazar la inscripción");
    } finally {
      setProcessing(null);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
    }).format(amount / 100);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Inscripciones Pendientes de Revisión</CardTitle>
            <CardDescription>
              Revisa los comprobantes de transferencia y aprueba o rechaza las inscripciones
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={fetchInscripciones}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Actualizar
          </Button>
        </CardHeader>
        <CardContent>
          {inscripciones.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No hay inscripciones pendientes de revisión
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Equipo</TableHead>
                  <TableHead>Torneo</TableHead>
                  <TableHead>Contacto</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Comprobante</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inscripciones.map((inscripcion) => (
                  <TableRow key={inscripcion.id}>
                    <TableCell className="text-sm">
                      {formatDate(inscripcion.created_at)}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{inscripcion.equipo?.nombre}</p>
                        <p className="text-sm text-muted-foreground">
                          Cap: {inscripcion.equipo?.capitan}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>{inscripcion.torneo?.nombre}</TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <p>{inscripcion.equipo?.email}</p>
                        <p className="text-muted-foreground">{inscripcion.equipo?.contacto}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(inscripcion.total)}
                    </TableCell>
                    <TableCell>
                      {inscripcion.ficha_url ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setViewingComprobante(inscripcion.ficha_url)}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          Ver
                        </Button>
                      ) : (
                        <Badge variant="outline">Sin comprobante</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => handleAprobar(inscripcion.id)}
                          disabled={processing === inscripcion.id}
                        >
                          {processing === inscripcion.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Check className="h-4 w-4 mr-1" />
                              Aprobar
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            setRejectDialog({ open: true, inscripcionId: inscripcion.id })
                          }
                          disabled={processing === inscripcion.id}
                        >
                          <X className="h-4 w-4 mr-1" />
                          Rechazar
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog para ver comprobante */}
      <Dialog open={!!viewingComprobante} onOpenChange={() => setViewingComprobante(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Comprobante de Pago</DialogTitle>
          </DialogHeader>
          {viewingComprobante && (
            <div className="flex justify-center">
              <SignedImage
                bucket="comprobantes"
                path={viewingComprobante}
                alt="Comprobante de pago"
                className="max-h-[70vh] object-contain rounded-lg"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog para rechazar */}
      <Dialog open={rejectDialog.open} onOpenChange={(open) => !open && setRejectDialog({ open: false, inscripcionId: "" })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rechazar Inscripción</DialogTitle>
            <DialogDescription>
              Indica el motivo del rechazo. El equipo será notificado.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="motivo">Motivo del rechazo</Label>
              <Textarea
                id="motivo"
                placeholder="Ej: El comprobante no corresponde al monto total, la imagen está ilegible..."
                value={motivoRechazo}
                onChange={(e) => setMotivoRechazo(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialog({ open: false, inscripcionId: "" })}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleRechazar} disabled={!!processing}>
              {processing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Confirmar Rechazo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
