import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Users, Calendar, Phone, FileCheck, Image, CreditCard, Receipt, DollarSign, Trophy, ChevronDown, ChevronRight, RotateCcw, Send, Copy, Loader2, Download, Pencil, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { SignedImage } from "@/components/SignedImage";
import { Button } from "@/components/ui/button";
import { RefundDialog } from "@/components/admin/RefundDialog";

const Equipos = () => {
  const [equipos, setEquipos] = useState<any[]>([]);
  const [inscripciones, setInscripciones] = useState<any[]>([]);
  const [torneos, setTorneos] = useState<any[]>([]);
  const [selectedTorneoId, setSelectedTorneoId] = useState<string>("todos");
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<{ url: string; bucket: string; title: string } | null>(null);
  const [selectedEquipo, setSelectedEquipo] = useState<any | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [canRefund, setCanRefund] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [resendingPayLink, setResendingPayLink] = useState(false);
  const [editingModalidad, setEditingModalidad] = useState(false);
  const [newModalidad, setNewModalidad] = useState<string>("");
  const [savingModalidad, setSavingModalidad] = useState(false);
  const [editingEquipoNombre, setEditingEquipoNombre] = useState(false);
  const [equipoNombreDraft, setEquipoNombreDraft] = useState("");
  const [savingEquipoNombre, setSavingEquipoNombre] = useState(false);
  const [editingParticipanteId, setEditingParticipanteId] = useState<string | null>(null);
  const [participanteNombreDraft, setParticipanteNombreDraft] = useState("");
  const [savingParticipante, setSavingParticipante] = useState(false);
  const navigate = useNavigate();

  const handleSaveEquipoNombre = async (equipoId: string, prevValue: string) => {
    const nuevo = equipoNombreDraft.trim();
    if (!nuevo || nuevo === prevValue) {
      setEditingEquipoNombre(false);
      return;
    }
    setSavingEquipoNombre(true);
    try {
      const { error } = await supabase
        .from("equipos")
        .update({ nombre: nuevo })
        .eq("id", equipoId);
      if (error) throw error;
      try {
        const { data: { user } } = await supabase.auth.getUser();
        await supabase.from("audit_log").insert({
          accion: "CAMBIO_NOMBRE_EQUIPO",
          entidad: "equipos",
          entidad_id: equipoId,
          actor_id: user?.id,
          detalles_json: { anterior: prevValue, nuevo },
        });
      } catch {}
      toast.success("Nombre del equipo actualizado");
      setEditingEquipoNombre(false);
      setSelectedEquipo((prev: any) => prev ? { ...prev, nombre: nuevo } : prev);
      await fetchEquipos(selectedTorneoId);
    } catch (e: any) {
      console.error("Error actualizando nombre del equipo:", e);
      toast.error(e.message || "No se pudo actualizar el nombre");
    } finally {
      setSavingEquipoNombre(false);
    }
  };

  const handleSaveParticipanteNombre = async (participanteId: string, prevValue: string) => {
    const nuevo = participanteNombreDraft.trim();
    if (!nuevo || nuevo === prevValue) {
      setEditingParticipanteId(null);
      return;
    }
    setSavingParticipante(true);
    try {
      const { error } = await supabase
        .from("participantes")
        .update({ nombre: nuevo })
        .eq("id", participanteId);
      if (error) throw error;
      try {
        const { data: { user } } = await supabase.auth.getUser();
        await supabase.from("audit_log").insert({
          accion: "CAMBIO_NOMBRE_PARTICIPANTE",
          entidad: "participantes",
          entidad_id: participanteId,
          actor_id: user?.id,
          detalles_json: { anterior: prevValue, nuevo },
        });
      } catch {}
      toast.success("Nombre del participante actualizado");
      setEditingParticipanteId(null);
      setSelectedEquipo((prev: any) => prev ? {
        ...prev,
        participantes: (prev.participantes || []).map((p: any) =>
          p.id === participanteId ? { ...p, nombre: nuevo } : p
        ),
      } : prev);
      await fetchEquipos(selectedTorneoId);
    } catch (e: any) {
      console.error("Error actualizando participante:", e);
      toast.error(e.message || "No se pudo actualizar el nombre");
    } finally {
      setSavingParticipante(false);
    }
  };

  const handleSaveModalidad = async (inscripcionId: string, prevValue: string | null) => {
    if (!newModalidad || newModalidad === prevValue) {
      setEditingModalidad(false);
      return;
    }
    setSavingModalidad(true);
    try {
      const { error } = await supabase
        .from("inscripciones")
        .update({ modalidad_participacion: newModalidad })
        .eq("id", inscripcionId);
      if (error) throw error;

      // Audit log (best-effort, no bloquea)
      try {
        const { data: { user } } = await supabase.auth.getUser();
        await supabase.from("audit_log").insert({
          accion: "CAMBIO_MODALIDAD_PARTICIPACION",
          entidad: "inscripciones",
          entidad_id: inscripcionId,
          actor_id: user?.id,
          detalles_json: { anterior: prevValue, nuevo: newModalidad },
        });
      } catch (auditErr) {
        console.warn("No se pudo registrar audit_log:", auditErr);
      }

      toast.success("Modalidad de participación actualizada");
      setEditingModalidad(false);
      // Refrescar datos
      await fetchEquipos(selectedTorneoId);
      // Actualizar referencia local del equipo abierto para reflejo inmediato
      setSelectedEquipo((prev: any) => prev ? { ...prev } : prev);
    } catch (e: any) {
      console.error("Error actualizando modalidad:", e);
      toast.error(e.message || "No se pudo actualizar la modalidad");
    } finally {
      setSavingModalidad(false);
    }
  };

  const handleResendPaymentLink = async (inscripcion: any) => {
    if (!inscripcion?.id) return;
    setResendingPayLink(true);
    try {
      const total = inscripcion.total ?? 0;
      const lineItems = [
        {
          price_data: {
            currency: "mxn",
            product_data: { name: `Inscripción ${inscripcion.torneos?.nombre || "Torneo"}` },
            unit_amount: total,
          },
          quantity: 1,
        },
      ];

      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { inscripcionId: inscripcion.id, line_items: lineItems },
      });

      if (error) throw new Error(error.message || "Error al generar link");
      if (!data?.url) throw new Error("No se recibió URL de pago");

      try {
        await navigator.clipboard.writeText(data.url);
        toast.success("Link de pago generado y copiado al portapapeles");
      } catch {
        toast.success("Link de pago generado");
      }

      window.open(data.url, "_blank");
    } catch (e: any) {
      console.error("Error generando link de pago:", e);
      toast.error(e.message || "No se pudo generar el link");
    } finally {
      setResendingPayLink(false);
    }
  };

  const handleExportExcel = () => {
    try {
      if (equipos.length === 0) {
        toast.error("No hay equipos para exportar");
        return;
      }

      const fmtFecha = (v: any) => {
        if (!v) return "";
        try { return new Date(v).toLocaleDateString("es-MX"); } catch { return String(v); }
      };
      const fmtEstadoPago = (e: string | null | undefined) => {
        if (!e) return "Sin inscripción";
        if (e === "PAGADO") return "Pagado";
        if (e === "RECHAZADO") return "Rechazado";
        if (e === "PENDIENTE_PAGO") return "Pendiente de pago";
        if (e === "EN_REVISION") return "En revisión";
        return e;
      };

      // Hoja 1: Equipos
      const equiposRows = equipos.map((eq) => {
        const insc = getEquipoInscripcion(eq.id);
        const torneoNombre = insc?.torneos?.nombre || "";
        const modalidadTorneo = insc?.torneos?.modalidad || "";
        const isJunior = modalidadTorneo === "JUNIOR";
        const pollasNombres = (insc?.inscripcion_pollas || [])
          .map((ip: any) => ip?.pollas?.nombre)
          .filter(Boolean)
          .join(", ");
        return {
          "Torneo": torneoNombre,
          "Modalidad torneo": modalidadTorneo,
          "Modalidad participación": isJunior ? (insc?.modalidad_participacion || "") : "",
          "Nombre equipo / participante": getDisplayNombre(eq),
          "Capitán / Adulto responsable": eq.capitan || "",
          "Email contacto": eq.email || "",
          "Teléfono contacto": eq.contacto || "",
          "Embarcación": eq.embarcacion || "",
          "Permiso #": eq.permiso_num || "",
          "Permiso (extraído del PDF)": eq.permiso_num_extraido || "",
          "Vigencia permiso": fmtFecha(eq.permiso_vigencia),
          "Estado equipo": eq.estado || "",
          "# Integrantes": getDisplayCount(eq),
          "Estado de pago": fmtEstadoPago(insc?.estado_pago),
          "Método de pago": insc?.metodo_pago || "",
          "Total (MXN)": insc?.total ? Number(insc.total) / 100 : 0,
          "Pollas inscritas": pollasNombres,
          "Fecha de inscripción": fmtFecha(insc?.created_at),
        };
      });

      // Hoja 2: Participantes (uno por fila)
      const participantesRows: any[] = [];
      equipos.forEach((eq) => {
        const insc = getEquipoInscripcion(eq.id);
        const torneoNombre = insc?.torneos?.nombre || "";
        (eq.participantes || []).forEach((p: any) => {
          participantesRows.push({
            "Torneo": torneoNombre,
            "Equipo": eq.nombre,
            "Nombre participante": p.nombre || "",
            "Rol en equipo": p.rol_en_equipo || "",
            "Es responsable": p.es_responsable ? "Sí" : "No",
            "Email": p.email || "",
            "Teléfono": p.telefono || "",
            "Fecha nacimiento": fmtFecha(p.fecha_nacimiento),
            "Estado pago": fmtEstadoPago(p.estado_pago),
          });
        });
      });

      const wb = XLSX.utils.book_new();
      const wsEquipos = XLSX.utils.json_to_sheet(equiposRows);
      const wsParts = XLSX.utils.json_to_sheet(participantesRows);

      // Auto-ancho de columnas
      const autoWidth = (rows: any[]) => {
        if (!rows.length) return [];
        const keys = Object.keys(rows[0]);
        return keys.map((k) => ({
          wch: Math.min(
            50,
            Math.max(k.length, ...rows.map((r) => String(r[k] ?? "").length)) + 2,
          ),
        }));
      };
      (wsEquipos as any)["!cols"] = autoWidth(equiposRows);
      (wsParts as any)["!cols"] = autoWidth(participantesRows);

      XLSX.utils.book_append_sheet(wb, wsEquipos, "Equipos");
      XLSX.utils.book_append_sheet(wb, wsParts, "Participantes");

      const torneoSlug =
        selectedTorneoId === "todos"
          ? "todos"
          : (torneos.find((t) => t.id === selectedTorneoId)?.nombre || "torneo")
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "");
      const fecha = new Date().toISOString().slice(0, 10);
      const filename = `equipos_${torneoSlug}_${fecha}.xlsx`;

      XLSX.writeFile(wb, filename);
      toast.success(`Exportado: ${filename}`);
    } catch (e: any) {
      console.error("Error exportando Excel:", e);
      toast.error(e?.message || "No se pudo exportar el Excel");
    }
  };
  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);

      const allowedRoles = ["ADMIN", "FINANZAS", "JUEZ", "OPERACIONES", "MARKETING"];
      const userHasAccess = roles?.some(r => allowedRoles.includes(r.role));

      if (!userHasAccess) {
        navigate("/");
        return;
      }

      setCanRefund(!!roles?.some(r => ["ADMIN", "FINANZAS"].includes(r.role)));
      setIsAdmin(!!roles?.some(r => r.role === "ADMIN"));

      await fetchTorneos();
      fetchEquipos("todos");
    } catch (error) {
      console.error("Error verificando acceso:", error);
      navigate("/");
    }
  };

  const handleTorneoChange = (value: string) => {
    setSelectedTorneoId(value);
    fetchEquipos(value);
  };

  const fetchTorneos = async () => {
    try {
      const { data, error } = await supabase
        .from("torneos")
        .select("id, nombre, activo, finalizado, modalidad")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      setTorneos(data || []);
    } catch (error: any) {
      console.error("Error al cargar torneos:", error);
      toast.error("Error al cargar torneos");
    }
  };

  const fetchEquipos = async (torneoId?: string) => {
    try {
      setLoading(true);
      
      let inscripcionesQuery = supabase
        .from("inscripciones")
        .select(`
          *,
          torneos(nombre, modalidad),
          inscripcion_pollas(*, pollas(*))
        `);
      
      if (torneoId && torneoId !== "todos") {
        inscripcionesQuery = inscripcionesQuery.eq("torneo_id", torneoId);
      }
      
      const { data: inscripcionesData, error: inscripcionesError } = await inscripcionesQuery;
      if (inscripcionesError) throw inscripcionesError;

      const equipoIds = inscripcionesData?.map(i => i.equipo_id) || [];
      
      if (torneoId && torneoId !== "todos" && equipoIds.length === 0) {
        setEquipos([]);
        setInscripciones([]);
        setLoading(false);
        return;
      }

      let equiposQuery = supabase
        .from("equipos")
        .select(`
          *,
          participantes(*)
        `)
        .order("created_at", { ascending: false });
      
      if (torneoId && torneoId !== "todos" && equipoIds.length > 0) {
        equiposQuery = equiposQuery.in("id", equipoIds);
      }

      const { data: equiposData, error: equiposError } = await equiposQuery;
      if (equiposError) throw equiposError;

      setEquipos(equiposData || []);
      setInscripciones(inscripcionesData || []);
    } catch (error: any) {
      console.error("Error al cargar equipos:", error);
      toast.error("Error al cargar equipos");
    } finally {
      setLoading(false);
    }
  };

  const getEquipoInscripcion = (equipoId: string) => {
    return inscripciones.find(i => i.equipo_id === equipoId);
  };

  const toggleGroup = (status: string) => {
    setCollapsedGroups(prev => ({ ...prev, [status]: !prev[status] }));
  };

  // Group equipos by estado
  const groupedEquipos = equipos.reduce((acc, eq) => {
    const status = eq.estado || "sin_estado";
    if (!acc[status]) acc[status] = [];
    acc[status].push(eq);
    return acc;
  }, {} as Record<string, any[]>);

  const statusOrder = ["activo", "inactivo", "sin_estado"];
  const sortedGroups = Object.keys(groupedEquipos).sort(
    (a, b) => (statusOrder.indexOf(a) === -1 ? 99 : statusOrder.indexOf(a)) - (statusOrder.indexOf(b) === -1 ? 99 : statusOrder.indexOf(b))
  );

  const statusLabel = (s: string) => {
    if (s === "activo") return "Activos";
    if (s === "inactivo") return "Inactivos";
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  const statusBadgeVariant = (s: string): "default" | "secondary" | "outline" => {
    if (s === "activo") return "default";
    if (s === "inactivo") return "secondary";
    return "outline";
  };

  const getEstadoPago = (equipoId: string) => {
    const insc = getEquipoInscripcion(equipoId);
    if (!insc) return null;
    return insc.estado_pago;
  };

  const getMetodoPago = (equipoId: string) => {
    const insc = getEquipoInscripcion(equipoId);
    return insc?.metodo_pago || null;
  };

  const pagoBadge = (estado: string | null, metodo?: string | null) => {
    if (!estado) return <span className="text-muted-foreground text-xs">Sin inscripción</span>;
    if (estado === "PAGADO") return <Badge variant="default" className="text-xs">Pagado</Badge>;
    if (estado === "RECHAZADO") return <Badge variant="destructive" className="text-xs">Rechazado</Badge>;
    if (estado === "PENDIENTE_PAGO") {
      return (
        <Badge variant="outline" className="text-xs border-warning text-warning">
          {metodo === "stripe" ? "Stripe sin confirmar" : "Pendiente de pago"}
        </Badge>
      );
    }
    // EN_REVISION (transferencia)
    return <Badge variant="outline" className="text-xs">En revisión</Badge>;
  };

  const selectedInscripcion = selectedEquipo ? getEquipoInscripcion(selectedEquipo.id) : null;
  const selectedTorneoData = torneos.find(t => t.id === selectedTorneoId);
  const isJuniorView = selectedTorneoData?.modalidad === 'JUNIOR';

  // Helper: detecta si un equipo específico es JUNIOR según su inscripción (funciona también en vista "Todos")
  const isEquipoJunior = (equipoId: string): boolean => {
    const insc = getEquipoInscripcion(equipoId);
    return insc?.torneos?.modalidad === 'JUNIOR';
  };

  // Helper: nombre a mostrar (hijos en JUNIOR, nombre del equipo en MARLIN/SABALO)
  const getDisplayNombre = (equipo: any): string => {
    if (!isEquipoJunior(equipo.id)) return equipo.nombre;
    const hijos = (equipo.participantes || []).filter((p: any) => !p.es_responsable);
    if (hijos.length === 0) return equipo.nombre;
    return hijos.map((p: any) => p.nombre).join(', ');
  };

  // Helper: cantidad de integrantes mostrada (excluye responsable en JUNIOR)
  const getDisplayCount = (equipo: any): number => {
    const parts = equipo.participantes || [];
    if (!isEquipoJunior(equipo.id)) return parts.length;
    return parts.filter((p: any) => !p.es_responsable).length;
  };

  if (loading) {
    return (
      <Layout>
        <div className="container py-12 text-center">
          <p className="text-muted-foreground">Cargando equipos...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4">
            {selectedTorneoData?.modalidad === 'JUNIOR' ? 'Participantes Registrados' : 'Equipos Registrados'}
          </h1>
          
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <p className="text-muted-foreground">
              {(() => {
                const pagados = equipos.filter(eq => getEstadoPago(eq.id) === 'PAGADO');
                const totalParticipantes = pagados.reduce((sum, eq) => sum + getDisplayCount(eq), 0);
                return `${totalParticipantes} participante${totalParticipantes !== 1 ? "s" : ""} pagado${totalParticipantes !== 1 ? "s" : ""}`;
              })()}
            </p>
            
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              <Button
                variant="outline"
                onClick={handleExportExcel}
                disabled={equipos.length === 0 || loading}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Exportar a Excel
              </Button>
              <div className="w-full sm:w-auto sm:min-w-[300px]">
                <Select value={selectedTorneoId} onValueChange={handleTorneoChange}>
                  <SelectTrigger className="w-full">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-4 w-4" />
                      <SelectValue placeholder="Selecciona un torneo" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos los Torneos</SelectItem>
                    {torneos.map((torneo) => (
                      <SelectItem key={torneo.id} value={torneo.id}>
                        <div className="flex items-center gap-2">
                          <span>{torneo.nombre}</span>
                          {torneo.finalizado && (
                            <Badge variant="secondary" className="text-xs">Finalizado</Badge>
                          )}
                          {!torneo.finalizado && torneo.activo && (
                            <Badge variant="default" className="text-xs">Activo</Badge>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        {equipos.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Users className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-xl font-semibold mb-2">No hay equipos registrados</h3>
              <p className="text-muted-foreground">
                Los equipos aparecerán aquí cuando se registren
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {sortedGroups.map((status) => {
              const group = groupedEquipos[status];
              const isOpen = !collapsedGroups[status];
              return (
                <Collapsible key={status} open={isOpen} onOpenChange={() => toggleGroup(status)}>
                  <CollapsibleTrigger className="flex items-center gap-3 w-full py-3 px-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer">
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <Badge variant={statusBadgeVariant(status)}>{statusLabel(status)}</Badge>
                    <span className="text-sm text-muted-foreground">
                      ({group.filter((eq: any) => getEstadoPago(eq.id) === 'PAGADO').reduce((sum: number, eq: any) => sum + getDisplayCount(eq), 0)} participantes pagados)
                    </span>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <Card className="mt-2">
                      <Table>
                        <TableHeader>
                          <TableRow>
                             <TableHead>Equipo / Participante</TableHead>
                             <TableHead>Capitán / Adulto Responsable</TableHead>
                             <TableHead className="text-center">Integrantes</TableHead>
                            <TableHead>Pago</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {group.map((equipo: any) => (
                            <TableRow
                              key={equipo.id}
                              className="cursor-pointer hover:bg-muted/50 transition-colors"
                              onClick={() => setSelectedEquipo(equipo)}
                            >
                              <TableCell className="font-medium">{getDisplayNombre(equipo)}</TableCell>
                              <TableCell className="text-muted-foreground">{equipo.capitan}</TableCell>
                              <TableCell className="text-center">{getDisplayCount(equipo)}</TableCell>
                              <TableCell>{pagoBadge(getEstadoPago(equipo.id), getMetodoPago(equipo.id))}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Card>
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
          </div>
        )}

        {/* Modal de detalle del equipo */}
        <Dialog open={!!selectedEquipo} onOpenChange={(open) => { if (!open) setSelectedEquipo(null); }}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl">
                {isAdmin && editingEquipoNombre ? (
                  <div className="flex items-center gap-2">
                    <Input
                      value={equipoNombreDraft}
                      onChange={(e) => setEquipoNombreDraft(e.target.value)}
                      className="text-2xl h-10"
                      autoFocus
                    />
                    <Button
                      size="icon"
                      variant="default"
                      onClick={() => handleSaveEquipoNombre(selectedEquipo.id, selectedEquipo.nombre)}
                      disabled={savingEquipoNombre}
                    >
                      {savingEquipoNombre ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setEditingEquipoNombre(false)}
                      disabled={savingEquipoNombre}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span>{selectedEquipo?.nombre}</span>
                    {isAdmin && selectedEquipo && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEquipoNombreDraft(selectedEquipo.nombre || "");
                          setEditingEquipoNombre(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                )}
              </DialogTitle>
              <DialogDescription className="flex gap-2 items-center pt-1">
                <Badge variant={selectedEquipo?.estado === "activo" ? "default" : "secondary"}>
                  {selectedEquipo?.estado}
                </Badge>
                {selectedInscripcion && pagoBadge(selectedInscripcion.estado_pago, selectedInscripcion.metodo_pago)}
              </DialogDescription>
            </DialogHeader>

            {selectedEquipo && (
              <div className="space-y-6 mt-2">
                {/* Info del equipo */}
                <div className="grid sm:grid-cols-3 gap-4">
                   <div className="flex items-start space-x-3">
                    <Users className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">{isJuniorView ? 'Adulto Responsable' : 'Capitán'}</p>
                      <p className="text-sm text-muted-foreground">{selectedEquipo.capitan}</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <Phone className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">Contacto</p>
                      <p className="text-sm text-muted-foreground">{selectedEquipo.contacto}</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <FileCheck className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">Permiso</p>
                      <p className="text-sm text-muted-foreground">{selectedEquipo.permiso_num}</p>
                      {selectedEquipo.permiso_num_extraido && (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium">Detectado del PDF:</span>{" "}
                          <span className="font-mono">{selectedEquipo.permiso_num_extraido}</span>
                        </p>
                      )}
                      {selectedEquipo.embarcacion && (
                        <p className="text-xs text-muted-foreground">
                          Embarcación: {selectedEquipo.embarcacion}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Vigencia: {new Date(selectedEquipo.permiso_vigencia).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Foto del permiso */}
                {selectedEquipo.permiso_foto_url && (
                  <div>
                    <h4 className="text-sm font-semibold mb-3 flex items-center">
                      <Image className="h-4 w-4 mr-2" />
                      Foto del Permiso de Pesca
                    </h4>
                    <div 
                      className="relative w-full max-w-sm cursor-pointer rounded-lg overflow-hidden border hover:opacity-80 transition-opacity"
                      onClick={() => {
                        setSelectedEquipo(null);
                        setTimeout(() => setSelectedImage({ 
                          url: selectedEquipo.permiso_foto_url, 
                          bucket: 'permisos', 
                          title: 'Permiso de Pesca' 
                        }), 150);
                      }}
                    >
                      <SignedImage
                        path={selectedEquipo.permiso_foto_url}
                        bucket="permisos"
                        alt="Permiso de pesca"
                        className="w-full h-auto"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Haz clic en la imagen para verla en tamaño completo
                    </p>
                  </div>
                )}

                {/* Información de inscripción */}
                {selectedInscripcion && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="text-sm font-semibold mb-3 flex items-center">
                        <Receipt className="h-4 w-4 mr-2" />
                        Información de Inscripción
                      </h4>
                      <div className="grid sm:grid-cols-3 gap-4">
                        <div className="flex items-start space-x-3">
                          <DollarSign className="h-5 w-5 text-muted-foreground mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">Total</p>
                            <p className="text-sm text-muted-foreground">${(selectedInscripcion.total / 100).toLocaleString()}</p>
                          </div>
                        </div>
                        <div className="flex items-start space-x-3">
                          <CreditCard className="h-5 w-5 text-muted-foreground mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">Método de Pago</p>
                            <p className="text-sm text-muted-foreground">{selectedInscripcion.metodo_pago}</p>
                          </div>
                        </div>
                        {selectedInscripcion.referencia && (
                          <div className="flex items-start space-x-3">
                            <FileCheck className="h-5 w-5 text-muted-foreground mt-0.5" />
                            <div>
                              <p className="text-sm font-medium">Referencia</p>
                              <p className="text-sm text-muted-foreground">{selectedInscripcion.referencia}</p>
                            </div>
                          </div>
                        )}
                        <div className="flex items-start space-x-3">
                          <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">Fecha de Inscripción</p>
                            <p className="text-sm text-muted-foreground">
                              {new Date(selectedInscripcion.created_at).toLocaleDateString('es-ES', {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                              })}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Modalidad de Participación (solo JUNIOR) */}
                      {selectedInscripcion.torneos?.modalidad === 'JUNIOR' && (
                        <div className="mt-4 p-3 rounded-md border bg-muted/30">
                          <div className="flex items-start justify-between gap-3 flex-wrap">
                            <div className="flex items-start space-x-3">
                              <Trophy className="h-5 w-5 text-muted-foreground mt-0.5" />
                              <div>
                                <p className="text-sm font-medium">Modalidad de Participación</p>
                                {!editingModalidad ? (
                                  <p className="text-sm text-muted-foreground">
                                    {selectedInscripcion.modalidad_participacion === 'muro'
                                      ? 'Pesca desde muro'
                                      : selectedInscripcion.modalidad_participacion === 'lancha'
                                      ? 'Pesca desde lancha'
                                      : 'No definida'}
                                  </p>
                                ) : (
                                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                                    <Select value={newModalidad} onValueChange={setNewModalidad}>
                                      <SelectTrigger className="w-[200px]">
                                        <SelectValue placeholder="Selecciona modalidad" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="muro">Pesca desde muro</SelectItem>
                                        <SelectItem value="lancha">Pesca desde lancha</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    <Button
                                      size="sm"
                                      onClick={() => handleSaveModalidad(selectedInscripcion.id, selectedInscripcion.modalidad_participacion)}
                                      disabled={savingModalidad || !newModalidad}
                                    >
                                      {savingModalidad ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar"}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setEditingModalidad(false)}
                                      disabled={savingModalidad}
                                    >
                                      Cancelar
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>
                            {isAdmin && !editingModalidad && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setNewModalidad(selectedInscripcion.modalidad_participacion || "");
                                  setEditingModalidad(true);
                                }}
                              >
                                Editar
                              </Button>
                            )}
                          </div>
                        </div>
                      )}

                      {selectedInscripcion.inscripcion_pollas && selectedInscripcion.inscripcion_pollas.length > 0 && (
                        <div className="mt-4">
                          <p className="text-sm font-medium mb-2">Pollas Seleccionadas:</p>
                          <div className="flex gap-2 flex-wrap">
                            {selectedInscripcion.inscripcion_pollas.map((ip: any) => (
                              <Badge key={ip.id} variant="secondary">
                                {ip.pollas?.nombre} - ${(ip.aporte / 100).toLocaleString()}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Ficha de pago */}
                      {selectedInscripcion.ficha_url && (
                        <div className="mt-4">
                          <p className="text-sm font-medium mb-2">Ficha de Pago:</p>
                          <div 
                            className="relative w-full max-w-sm cursor-pointer rounded-lg overflow-hidden border hover:opacity-80 transition-opacity"
                            onClick={() => {
                              const fichaUrl = selectedInscripcion.ficha_url;
                              setSelectedEquipo(null);
                              setTimeout(() => setSelectedImage({ 
                                url: fichaUrl, 
                                bucket: 'comprobantes', 
                                title: 'Ficha de Pago' 
                              }), 150);
                            }}
                          >
                            <SignedImage
                              path={selectedInscripcion.ficha_url}
                              bucket="comprobantes"
                              alt="Ficha de pago"
                              className="w-full h-auto"
                            />
                          </div>
                          <p className="text-xs text-muted-foreground mt-2">
                            Haz clic en la imagen para verla en tamaño completo
                          </p>
                        </div>
                      )}

                      {/* Acciones admin: Reenviar link de pago Stripe */}
                      {canRefund &&
                        selectedInscripcion.estado_pago === "PENDIENTE_PAGO" &&
                        selectedInscripcion.metodo_pago === "stripe" && (
                          <div className="mt-6 pt-4 border-t border-warning/20">
                            <p className="text-xs text-muted-foreground mb-2 font-medium">
                              Acciones de administrador
                            </p>
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => handleResendPaymentLink(selectedInscripcion)}
                              disabled={resendingPayLink}
                            >
                              {resendingPayLink ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <Send className="h-4 w-4 mr-2" />
                              )}
                              Generar y copiar link de pago
                            </Button>
                            <p className="text-xs text-muted-foreground mt-2">
                              Se abrirá el checkout en una pestaña nueva y se copiará el link al portapapeles para enviarlo al capitán.
                            </p>
                          </div>
                        )}

                      {/* Acciones admin: Reembolsar Stripe */}
                      {canRefund &&
                        selectedInscripcion.estado_pago === "PAGADO" &&
                        selectedInscripcion.metodo_pago === "stripe" &&
                        selectedInscripcion.referencia?.startsWith("pi_") && (
                          <div className="mt-6 pt-4 border-t border-destructive/20">
                            <p className="text-xs text-muted-foreground mb-2 font-medium">
                              Acciones de administrador
                            </p>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setRefundOpen(true)}
                            >
                              <RotateCcw className="h-4 w-4 mr-2" />
                              Reembolsar pago en Stripe
                            </Button>
                          </div>
                        )}
                    </div>
                  </>
                )}

                {/* Participantes */}
                {(() => {
                  const allParts = selectedEquipo.participantes || [];
                  const isJunior = isEquipoJunior(selectedEquipo.id);
                  const visibles = isJunior
                    ? allParts.filter((p: any) => !p.es_responsable)
                    : allParts;

                  if (visibles.length === 0) return null;

                  return (
                    <>
                      <Separator />
                      <div>
                        <h4 className="text-sm font-semibold mb-3 flex items-center">
                          <Users className="h-4 w-4 mr-2" />
                          Participantes ({visibles.length})
                        </h4>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Nombre</TableHead>
                              <TableHead>Rol</TableHead>
                              <TableHead>Reglamento</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {visibles.map((participante: any) => (
                              <TableRow key={participante.id}>
                                <TableCell className="font-medium">
                                  {isAdmin && editingParticipanteId === participante.id ? (
                                    <div className="flex items-center gap-1">
                                      <Input
                                        value={participanteNombreDraft}
                                        onChange={(e) => setParticipanteNombreDraft(e.target.value)}
                                        className="h-8"
                                        autoFocus
                                      />
                                      <Button
                                        size="icon"
                                        variant="default"
                                        className="h-8 w-8 shrink-0"
                                        onClick={() => handleSaveParticipanteNombre(participante.id, participante.nombre)}
                                        disabled={savingParticipante}
                                      >
                                        {savingParticipante ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                                      </Button>
                                      <Button
                                        size="icon"
                                        variant="ghost"
                                        className="h-8 w-8 shrink-0"
                                        onClick={() => setEditingParticipanteId(null)}
                                        disabled={savingParticipante}
                                      >
                                        <X className="h-3 w-3" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2">
                                      <span>{participante.nombre}</span>
                                      {isAdmin && (
                                        <Button
                                          size="icon"
                                          variant="ghost"
                                          className="h-7 w-7"
                                          onClick={() => {
                                            setParticipanteNombreDraft(participante.nombre || "");
                                            setEditingParticipanteId(participante.id);
                                          }}
                                        >
                                          <Pencil className="h-3 w-3" />
                                        </Button>
                                      )}
                                    </div>
                                  )}
                                </TableCell>
                                <TableCell>{participante.rol_en_equipo}</TableCell>
                                <TableCell>
                                  {participante.acepta_reglamento ? (
                                    <Badge variant="default" className="text-xs">Aceptado</Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-xs">Pendiente</Badge>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </>
                  );
                })()}

                <div className="flex items-center text-xs text-muted-foreground">
                  <Calendar className="h-3 w-3 mr-1" />
                  Registrado el {new Date(selectedEquipo.created_at).toLocaleDateString('es-ES', { 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Dialog de reembolso Stripe */}
        {selectedInscripcion?.referencia && (
          <RefundDialog
            open={refundOpen}
            onOpenChange={setRefundOpen}
            paymentIntent={selectedInscripcion.referencia}
            inscripcionId={selectedInscripcion.id}
            equipoNombre={selectedEquipo?.nombre}
            monto={selectedInscripcion.total}
            onSuccess={() => {
              setRefundOpen(false);
              setSelectedEquipo(null);
              fetchEquipos(selectedTorneoId);
            }}
          />
        )}

        {/* Dialog para ver la imagen en tamaño completo */}
        <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>{selectedImage?.title || 'Imagen'}</DialogTitle>
              <DialogDescription>Vista ampliada de la imagen</DialogDescription>
            </DialogHeader>
            {selectedImage && (
              <SignedImage
                path={selectedImage.url}
                bucket={selectedImage.bucket}
                alt={selectedImage.title}
                className="w-full h-auto rounded-lg"
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default Equipos;
