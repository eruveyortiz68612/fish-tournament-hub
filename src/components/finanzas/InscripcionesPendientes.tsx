import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, X, Eye, Loader2, RefreshCw, ChevronDown, ChevronUp, Users, Trophy, TrendingUp, Plus } from "lucide-react";
import { toast } from "sonner";
import { SignedImage } from "@/components/SignedImage";
import { AgregarPollaManualDialog } from "@/components/finanzas/AgregarPollaManualDialog";

interface Participante {
  id: string;
  nombre: string;
  rol_en_equipo: string;
}

interface PollaSeleccionada {
  id: string;
  aporte: number;
  polla: {
    id: string;
    nombre: string;
    monto: number;
  };
}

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
    costo_inscripcion: number;
  };
  participantes: Participante[];
  pollas: PollaSeleccionada[];
}

interface PollaPendiente {
  id: string;
  inscripcion_id: string;
  polla_id: string;
  aporte: number;
  estado: string;
  created_at: string;
  comprobante_url: string | null;
  polla: {
    nombre: string;
  };
  inscripcion: {
    id: string;
    equipo: {
      id: string;
      nombre: string;
      capitan: string;
      email: string;
      contacto: string;
    };
    torneo: {
      nombre: string;
    };
  };
}

interface InscripcionesPendientesProps {
  torneoId?: string;
}

export function InscripcionesPendientes({ torneoId }: InscripcionesPendientesProps) {
  const [inscripciones, setInscripciones] = useState<InscripcionPendiente[]>([]);
  const [pollasPendientes, setPollasPendientes] = useState<PollaPendiente[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingPollas, setLoadingPollas] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [viewingComprobante, setViewingComprobante] = useState<string | null>(null);
  const [comprobanteIndex, setComprobanteIndex] = useState(0);
  const comprobantePaths = (viewingComprobante || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [rejectDialog, setRejectDialog] = useState<{ open: boolean; inscripcionId: string }>({
    open: false,
    inscripcionId: "",
  });
  const [rejectPollaDialog, setRejectPollaDialog] = useState<{ open: boolean; pollaId: string }>({
    open: false,
    pollaId: "",
  });
  const [motivoRechazo, setMotivoRechazo] = useState("");
  const [motivoRechazoPollas, setMotivoRechazoPollas] = useState("");
  const [agregarPollaOpen, setAgregarPollaOpen] = useState(false);

  useEffect(() => {
    fetchInscripciones();
    fetchPollasPendientes();
  }, [torneoId]);

  const toggleRow = (id: string) => {
    setExpandedRows((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const fetchInscripciones = async () => {
    setLoading(true);
    try {
      let query = supabase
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
            nombre,
            costo_inscripcion
          )
        `)
        .eq("estado_pago", "EN_REVISION")
        .eq("metodo_pago", "transferencia")
        .order("created_at", { ascending: true });

      if (torneoId && torneoId !== "todos") {
        query = query.eq("torneo_id", torneoId);
      }

      const { data: inscripcionesData, error } = await query;

      if (error) throw error;

      const enrichedInscripciones = await Promise.all(
        (inscripcionesData || []).map(async (inscripcion: any) => {
          const { data: participantes } = await supabase
            .from("participantes")
            .select("id, nombre, rol_en_equipo")
            .eq("equipo_id", inscripcion.equipo?.id);

          const { data: pollasData } = await supabase
            .from("inscripcion_pollas")
            .select(`
              id,
              aporte,
              polla:pollas (
                id,
                nombre,
                monto
              )
            `)
            .eq("inscripcion_id", inscripcion.id);

          return {
            ...inscripcion,
            participantes: participantes || [],
            pollas: pollasData || [],
          };
        })
      );

      setInscripciones(enrichedInscripciones);
    } catch (error: any) {
      console.error("Error fetching inscripciones:", error);
      toast.error("Error al cargar inscripciones pendientes");
    } finally {
      setLoading(false);
    }
  };

  const fetchPollasPendientes = async () => {
    setLoadingPollas(true);
    try {
      const { data, error } = await supabase
        .from("inscripcion_pollas")
        .select(`
          id,
          inscripcion_id,
          polla_id,
          aporte,
          estado,
          created_at,
          comprobante_url,
          polla:pollas (
            nombre
          ),
          inscripcion:inscripciones (
            id,
            equipo:equipos (
              id,
              nombre,
              capitan,
              email,
              contacto
            ),
            torneo:torneos (
              nombre
            )
          )
        `)
        .eq("estado", "pendiente_revision")
        // Solo las pollas agregadas después con su propio comprobante.
        // Las pollas incluidas en la inscripción se aprueban junto con ella.
        .not("comprobante_url", "is", null)
        .order("created_at", { ascending: true });

      if (error) throw error;
      setPollasPendientes((data as any) || []);
    } catch (error: any) {
      console.error("Error fetching pollas pendientes:", error);
    } finally {
      setLoadingPollas(false);
    }
  };

  const handleAprobar = async (inscripcionId: string) => {
    const inscripcion = inscripciones.find((i) => i.id === inscripcionId);

    if (!inscripcion?.ficha_url) {
      toast.error("No se puede aprobar una inscripción sin comprobante");
      return;
    }

    setProcessing(inscripcionId);
    try {
      const { error } = await supabase
        .from("inscripciones")
        .update({ estado_pago: "PAGADO" })
        .eq("id", inscripcionId);

      if (error) throw error;

      // Activar las pollas incluidas en esta inscripción (mismo comprobante aprobado)
      await supabase
        .from("inscripcion_pollas")
        .update({ estado: "activa" })
        .eq("inscripcion_id", inscripcionId)
        .eq("estado", "pendiente_revision")
        .is("comprobante_url", null);



      // Automatically create income record
      if (inscripcion) {
        const equipoNombre = inscripcion.equipo?.nombre || "Equipo";
        await supabase.from("ingresos").insert({
          torneo_id: inscripcion.torneo?.id,
          monto: inscripcion.total,
          tipo: "inscripcion",
          origen: `Inscripción - ${equipoNombre}`,
          referencia: inscripcionId,
        });
      }
      
      // Create in-app success notification
      if (inscripcion?.equipo) {
        await supabase.from("notificaciones").insert({
          equipo_id: inscripcion.equipo.id,
          tipo: "exito_inscripcion",
          titulo: "¡Inscripción Aprobada!",
          mensaje: `Tu inscripción al torneo "${inscripcion.torneo?.nombre}" ha sido aprobada exitosamente. ¡Bienvenido al torneo! Ya puedes registrar tus capturas.`,
        });
      }

      if (inscripcion?.equipo?.email) {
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

      // Send WhatsApp notification with receipt link
      if (inscripcion?.equipo?.contacto) {
        try {
          const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
          const reciboUrl = `${supabaseUrl}/functions/v1/generar-recibo-pdf?id=${inscripcionId}`;
          const mensaje = `🎣 ¡Inscripción Aprobada!\n\nHola, equipo *${inscripcion.equipo.nombre}*.\n\nSu inscripción al torneo *${inscripcion.torneo?.nombre}* ha sido aprobada exitosamente. 🎉\n\n📄 Descarga tu recibo y código QR aquí:\n${reciboUrl}\n\n¡Buena pesca! 🐟`;
          
          let phoneNumber = inscripcion.equipo.contacto.replace(/\s|-/g, '');
          if (/^\d{10}$/.test(phoneNumber)) {
            phoneNumber = '+52' + phoneNumber;
          }
          
          await supabase.functions.invoke("enviar-whatsapp", {
            body: {
              to: phoneNumber,
              message: mensaje,
            },
          });
        } catch (whatsappError) {
          console.error("Error sending WhatsApp notification:", whatsappError);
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

    const inscripcion = inscripciones.find((i) => i.id === rejectDialog.inscripcionId);
    setProcessing(rejectDialog.inscripcionId);
    try {
      const { error } = await supabase
        .from("inscripciones")
        .update({ 
          estado_pago: "RECHAZADO",
          motivo_rechazo: motivoRechazo
        })
        .eq("id", rejectDialog.inscripcionId);

      if (error) throw error;

      // Las pollas incluidas quedan rechazadas junto con la inscripción
      await supabase
        .from("inscripcion_pollas")
        .update({ estado: "rechazada", motivo_rechazo: motivoRechazo })
        .eq("inscripcion_id", rejectDialog.inscripcionId)
        .is("comprobante_url", null);



      // Create in-app notification
      if (inscripcion?.equipo) {
        await supabase.from("notificaciones").insert({
          equipo_id: inscripcion.equipo.id,
          tipo: "rechazo_inscripcion",
          titulo: "Inscripción Rechazada",
          mensaje: `Tu inscripción al torneo "${inscripcion.torneo?.nombre}" ha sido rechazada. Motivo: ${motivoRechazo}`,
        });
      }

      toast.success("Inscripción rechazada y notificación enviada");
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

  const handleAprobarPolla = async (pollaId: string) => {
    const polla = pollasPendientes.find((p) => p.id === pollaId);
    setProcessing(pollaId);
    try {
      const { error } = await supabase
        .from("inscripcion_pollas")
        .update({ estado: "activa" })
        .eq("id", pollaId);

      if (error) throw error;

      // Automatically create income record for the approved polla
      if (polla?.inscripcion) {
        const equipoNombre = polla.inscripcion.equipo?.nombre || "Equipo";
        const pollaNombre = polla.polla?.nombre || "Polla";
        
        // Get torneo_id from the inscripcion
        const { data: inscripcionData } = await supabase
          .from("inscripciones")
          .select("torneo_id")
          .eq("id", polla.inscripcion_id)
          .single();

        if (inscripcionData) {
          await supabase.from("ingresos").insert({
            torneo_id: inscripcionData.torneo_id,
            monto: polla.aporte,
            tipo: "polla",
            origen: `Polla ${pollaNombre} - ${equipoNombre}`,
            referencia: pollaId,
          });
        }
      }

      // Create in-app success notification
      if (polla?.inscripcion?.equipo) {
        await supabase.from("notificaciones").insert({
          equipo_id: polla.inscripcion.equipo.id,
          tipo: "exito_polla",
          titulo: "¡Pago de Polla Aprobado!",
          mensaje: `Tu pago para la polla "${polla.polla?.nombre}" ha sido aprobado exitosamente. ¡Ya estás participando!`,
        });
      }

      toast.success("Polla aprobada exitosamente");
      fetchPollasPendientes();
    } catch (error: any) {
      console.error("Error approving polla:", error);
      toast.error("Error al aprobar la polla");
    } finally {
      setProcessing(null);
    }
  };

  const handleRechazarPolla = async () => {
    if (!motivoRechazoPollas.trim()) {
      toast.error("Debes indicar el motivo del rechazo");
      return;
    }

    const polla = pollasPendientes.find((p) => p.id === rejectPollaDialog.pollaId);
    setProcessing(rejectPollaDialog.pollaId);
    try {
      // First update with rejection reason
      const { error: updateError } = await supabase
        .from("inscripcion_pollas")
        .update({ motivo_rechazo: motivoRechazoPollas })
        .eq("id", rejectPollaDialog.pollaId);

      if (updateError) throw updateError;

      // Create in-app notification before deleting
      if (polla?.inscripcion?.equipo) {
        await supabase.from("notificaciones").insert({
          equipo_id: polla.inscripcion.equipo.id,
          tipo: "rechazo_polla",
          titulo: "Polla Rechazada",
          mensaje: `Tu solicitud para la polla "${polla.polla?.nombre}" ha sido rechazada. Motivo: ${motivoRechazoPollas}`,
        });
      }

      const { error } = await supabase
        .from("inscripcion_pollas")
        .delete()
        .eq("id", rejectPollaDialog.pollaId);

      if (error) throw error;

      toast.success("Polla rechazada y notificación enviada");
      setRejectPollaDialog({ open: false, pollaId: "" });
      setMotivoRechazoPollas("");
      fetchPollasPendientes();
    } catch (error: any) {
      console.error("Error rejecting polla:", error);
      toast.error("Error al rechazar la polla");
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

  const handleRefresh = () => {
    fetchInscripciones();
    fetchPollasPendientes();
  };

  const totalPendientes = inscripciones.length + pollasPendientes.length;

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Inscripciones/Pollas Pendientes</CardTitle>
            <CardDescription>
              Revisa los comprobantes y aprueba o rechaza las inscripciones y pollas
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Actualizar
          </Button>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="inscripciones" className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="inscripciones" className="flex items-center gap-2">
                <Trophy className="h-4 w-4" />
                Inscripciones
                {inscripciones.length > 0 && (
                  <Badge variant="secondary" className="ml-1">{inscripciones.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="pollas" className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Pollas
                {pollasPendientes.length > 0 && (
                  <Badge variant="secondary" className="ml-1">{pollasPendientes.length}</Badge>
                )}
              </TabsTrigger>
            </TabsList>

            {/* Tab: Inscripciones */}
            <TabsContent value="inscripciones">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : inscripciones.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No hay inscripciones pendientes de revisión
                </div>
              ) : (
                <div className="space-y-4">
                  {inscripciones.map((inscripcion) => (
                    <Card key={inscripcion.id} className="border">
                      <Collapsible open={expandedRows.has(inscripcion.id)}>
                        <div className="p-4">
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-4">
                              <CollapsibleTrigger asChild>
                                <Button variant="ghost" size="sm" onClick={() => toggleRow(inscripcion.id)}>
                                  {expandedRows.has(inscripcion.id) ? (
                                    <ChevronUp className="h-4 w-4" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4" />
                                  )}
                                </Button>
                              </CollapsibleTrigger>
                              <div>
                                <p className="font-semibold">{inscripcion.equipo?.nombre}</p>
                                <p className="text-sm text-muted-foreground">
                                  Cap: {inscripcion.equipo?.capitan} • {formatDate(inscripcion.created_at)}
                                </p>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-3">
                              <Badge variant="secondary">{inscripcion.torneo?.nombre}</Badge>
                              <span className="font-bold text-lg">{formatCurrency(inscripcion.total)}</span>
                              
                              {inscripcion.ficha_url ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setViewingComprobante(inscripcion.ficha_url)}
                                >
                                  <Eye className="h-4 w-4 mr-1" />
                                  Ver Comprobante
                                </Button>
                              ) : (
                                <Badge variant="outline">Sin comprobante</Badge>
                              )}
                              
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
                          </div>
                        </div>

                        <CollapsibleContent>
                          <div className="px-4 pb-4 pt-2 border-t bg-muted/30">
                            <div className="grid md:grid-cols-3 gap-6">
                              <div>
                                <h4 className="font-medium mb-2 text-sm text-muted-foreground">Contacto</h4>
                                <div className="text-sm space-y-1">
                                  <p>{inscripcion.equipo?.email}</p>
                                  <p>{inscripcion.equipo?.contacto}</p>
                                </div>
                              </div>

                              <div>
                                <h4 className="font-medium mb-2 text-sm text-muted-foreground flex items-center gap-1">
                                  <Users className="h-4 w-4" />
                                  Miembros del Equipo ({inscripcion.participantes.length})
                                </h4>
                                <div className="space-y-1">
                                  {inscripcion.participantes.length > 0 ? (
                                    inscripcion.participantes.map((p) => (
                                      <div key={p.id} className="flex items-center gap-2 text-sm">
                                        <Badge variant="outline" className="text-xs">
                                          {p.rol_en_equipo}
                                        </Badge>
                                        <span>{p.nombre}</span>
                                      </div>
                                    ))
                                  ) : (
                                    <p className="text-sm text-muted-foreground">Sin miembros registrados</p>
                                  )}
                                </div>
                              </div>

                              <div>
                                <h4 className="font-medium mb-2 text-sm text-muted-foreground flex items-center gap-1">
                                  <Trophy className="h-4 w-4" />
                                  Desglose de Costos
                                </h4>
                                <div className="space-y-1 text-sm">
                                  <div className="flex justify-between">
                                    <span>Inscripción Base</span>
                                    <span className="font-medium">
                                      {formatCurrency(inscripcion.torneo?.costo_inscripcion || 0)}
                                    </span>
                                  </div>
                                  
                                  {inscripcion.pollas.length > 0 ? (
                                    <>
                                      <div className="text-xs text-muted-foreground pt-1">Pollas:</div>
                                      {inscripcion.pollas.map((ip) => (
                                        <div key={ip.id} className="flex justify-between pl-2">
                                          <span>{ip.polla?.nombre}</span>
                                          <span className="font-medium">
                                            {formatCurrency(ip.aporte)}
                                          </span>
                                        </div>
                                      ))}
                                    </>
                                  ) : (
                                    <p className="text-muted-foreground text-xs">Sin pollas adicionales</p>
                                  )}
                                  
                                  <div className="flex justify-between pt-2 border-t font-semibold">
                                    <span>Total</span>
                                    <span>{formatCurrency(inscripcion.total)}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Tab: Pollas Pendientes */}
            <TabsContent value="pollas">
              <div className="flex justify-end mb-3">
                <Button size="sm" onClick={() => setAgregarPollaOpen(true)}>
                  <Plus className="h-4 w-4 mr-1" />
                  Agregar Polla Manual
                </Button>
              </div>
              {loadingPollas ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : pollasPendientes.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No hay pollas pendientes de revisión
                </div>
              ) : (
                <div className="space-y-4">
                  {pollasPendientes.map((polla) => (
                    <Card key={polla.id} className="border p-4">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <TrendingUp className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-semibold">{polla.polla?.nombre}</p>
                            <p className="text-sm text-muted-foreground">
                              {polla.inscripcion?.equipo?.nombre} • Cap: {polla.inscripcion?.equipo?.capitan}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatDate(polla.created_at)}
                            </p>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-3">
                          <Badge variant="secondary">{polla.inscripcion?.torneo?.nombre}</Badge>
                          <span className="font-bold text-lg">{formatCurrency(polla.aporte)}</span>
                          
                          {polla.comprobante_url ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setComprobanteIndex(0);
                                setViewingComprobante(polla.comprobante_url);
                              }}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              Ver Comprobante
                            </Button>
                          ) : (
                            <Badge variant="outline">Sin comprobante</Badge>
                          )}
                          
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => handleAprobarPolla(polla.id)}
                            disabled={processing === polla.id}
                          >
                            {processing === polla.id ? (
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
                            onClick={() => setRejectPollaDialog({ open: true, pollaId: polla.id })}
                            disabled={processing === polla.id}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Rechazar
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Dialog para ver comprobante(s) */}
      <Dialog
        open={!!viewingComprobante}
        onOpenChange={() => {
          setViewingComprobante(null);
          setComprobanteIndex(0);
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {comprobantePaths.length > 1
                ? `Comprobantes de Pago (${comprobanteIndex + 1} de ${comprobantePaths.length})`
                : "Comprobante de Pago"}
            </DialogTitle>
          </DialogHeader>
          {comprobantePaths.length > 0 && (
            <div className="space-y-3">
              <div className="flex justify-center">
                <SignedImage
                  bucket="comprobantes"
                  path={comprobantePaths[Math.min(comprobanteIndex, comprobantePaths.length - 1)]}
                  alt="Comprobante de pago"
                  className="max-h-[70vh] object-contain rounded-lg"
                />
              </div>
              {comprobantePaths.length > 1 && (
                <div className="flex items-center justify-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={comprobanteIndex === 0}
                    onClick={() => setComprobanteIndex((i) => Math.max(0, i - 1))}
                  >
                    Anterior
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    {comprobanteIndex + 1} / {comprobantePaths.length}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={comprobanteIndex >= comprobantePaths.length - 1}
                    onClick={() =>
                      setComprobanteIndex((i) => Math.min(comprobantePaths.length - 1, i + 1))
                    }
                  >
                    Siguiente
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog para rechazar inscripción */}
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

      {/* Dialog para rechazar polla */}
      <Dialog open={rejectPollaDialog.open} onOpenChange={(open) => {
        if (!open) {
          setRejectPollaDialog({ open: false, pollaId: "" });
          setMotivoRechazoPollas("");
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rechazar Polla</DialogTitle>
            <DialogDescription>
              Indica el motivo del rechazo. Esta acción eliminará la solicitud.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="motivo-polla">Motivo del rechazo</Label>
              <Textarea
                id="motivo-polla"
                placeholder="Ej: El comprobante no corresponde al monto, la imagen está ilegible..."
                value={motivoRechazoPollas}
                onChange={(e) => setMotivoRechazoPollas(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setRejectPollaDialog({ open: false, pollaId: "" });
              setMotivoRechazoPollas("");
            }}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleRechazarPolla} disabled={!!processing}>
              {processing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Confirmar Rechazo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AgregarPollaManualDialog
        open={agregarPollaOpen}
        onOpenChange={setAgregarPollaOpen}
        torneoId={torneoId}
        onSuccess={() => {
          fetchPollasPendientes();
        }}
      />
    </>
  );
}
