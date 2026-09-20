import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { toast } from "sonner";
import { CapturaReview } from "@/components/jueceo/CapturaReview";
import { CapturaManualDialog } from "@/components/jueceo/CapturaManualDialog";
import { CapturaMediaGallery } from "@/components/captura/CapturaMediaGallery";
import { LeaderboardPreview } from "@/components/jueceo/LeaderboardPreview";
import { Button } from "@/components/ui/button";
import { Trophy, CheckCircle, XCircle, Clock, ChevronRight, Award, Weight, Ruler, User, Plus, Eye } from "lucide-react";
import { formatPuntos } from "@/lib/sabaloWeight";
import { isTestMode, getTestTorneoId } from "@/lib/testMode";
import { getMarlinPesoKg } from "@/lib/marlinRanking";


const Jueceo = () => {
  const [capturasReportadas, setCapturasReportadas] = useState<any[]>([]);
  const [capturasPublicadas, setCapturasPublicadas] = useState<any[]>([]);
  const [capturasRechazadas, setCapturasRechazadas] = useState<any[]>([]);
  const [equipos, setEquipos] = useState<any[]>([]);
  const [participantes, setParticipantes] = useState<any[]>([]);
  const [torneos, setTorneos] = useState<any[]>([]);
  const [selectedTorneoId, setSelectedTorneoId] = useState<string>("todos");
  const [loading, setLoading] = useState(true);
  const [selectedCaptura, setSelectedCaptura] = useState<any | null>(null);
  const [detailTab, setDetailTab] = useState<"pendientes" | "aprobadas" | "rechazadas">("pendientes");
  const [manualOpen, setManualOpen] = useState(false);

  useEffect(() => {
    checkAccess();
    fetchTorneos();
  }, []);

  useEffect(() => {
    if (selectedTorneoId && selectedTorneoId !== "todos") {
      fetchData();
    } else {
      setCapturasReportadas([]);
      setCapturasPublicadas([]);
      setCapturasRechazadas([]);
      setLoading(false);
    }
  }, [selectedTorneoId, torneos]);

  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [isJuez, setIsJuez] = useState(false);

  const checkAccess = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Debes iniciar sesión");
      setHasAccess(false);
      window.location.href = "/auth";
      return;
    }

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const allowed = roles?.some(r =>
      r.role === "JUEZ" || r.role === "OPERACIONES" || r.role === "ADMIN"
    ) ?? false;

    setIsJuez(roles?.some(r => r.role === "JUEZ" || r.role === "ADMIN") ?? false);

    if (!allowed) {
      toast.error("No tienes permisos para acceder a esta página");
      setHasAccess(false);
      window.location.href = "/";
      return;
    }

    setHasAccess(true);
  };


  const fetchTorneos = async () => {
    const { data } = await supabase.from("torneos").select("id, nombre, activo, finalizado, modalidad, es_prueba");
    if (data) {
      setTorneos(data);
      const testId = isTestMode() ? getTestTorneoId() : null;
      const prueba = testId ? data.find(t => t.id === testId) : null;
      if (prueba) {
        setSelectedTorneoId(prueba.id);
        return;
      }
      const activo = data.find(t => t.activo && !t.finalizado && !(t as any).es_prueba);
      if (activo) {
        setSelectedTorneoId(activo.id);
      }
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const filter = selectedTorneoId !== "todos" ? selectedTorneoId : null;

      let capturasQ = supabase.from("capturas").select("*").order("created_at", { ascending: false });
      if (filter) {
        capturasQ = capturasQ.eq("torneo_id", filter);
      }

      const [capturasData, equiposData, participantesData] = await Promise.all([
        capturasQ,
        supabase.from("equipos").select("id, nombre"),
        supabase.from("participantes").select("id, nombre"),
      ]);

      if (capturasData.data) {
        setCapturasReportadas(capturasData.data.filter(c => c.estado === "REPORTADO"));
        setCapturasPublicadas(capturasData.data.filter(c => c.estado === "PUBLICADO" || c.estado === "PENDIENTE_PUBLICACION"));
        setCapturasRechazadas(capturasData.data.filter(c => c.estado === "RECHAZADO"));
      }

      
      setEquipos(equiposData.data || []);
      setParticipantes(participantesData.data || []);
    } catch (error) {
      toast.error("Error al cargar datos");
    } finally {
      setLoading(false);
    }
  };

  const getEquipo = (equipoId: string) => equipos.find(e => e.id === equipoId);
  const getParticipante = (participanteId: string | null | undefined) =>
    participanteId ? participantes.find(p => p.id === participanteId) : undefined;
  const getTorneo = (torneoId: string) => torneos.find(t => t.id === torneoId);

  const formatFecha = (fecha: string) => {
    return new Date(fecha).toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  };

  const handleRowClick = (captura: any, tab: "pendientes" | "aprobadas" | "rechazadas") => {
    setSelectedCaptura(captura);
    setDetailTab(tab);
  };

  const handleDetailClose = () => {
    setSelectedCaptura(null);
  };

  const handleSuccess = () => {
    setSelectedCaptura(null);
    fetchData();
  };

  const renderCapturasAgrupadas = (
    capturas: any[],
    tab: "pendientes" | "aprobadas",
    emptyIcon: React.ReactNode,
    emptyTitle: string,
  ) => {
    if (capturas.length === 0) {
      return (
        <Card>
          <CardContent className="py-12 text-center">
            {emptyIcon}
            <h3 className="text-xl font-semibold mb-2">{emptyTitle}</h3>
          </CardContent>
        </Card>
      );
    }

    // Agrupar por participante_id; si no hay, por equipo_id para no fusionar equipos distintos
    const grupos = new Map<string, { participanteId: string | null; equipoId: string | null; capturas: any[] }>();
    capturas.forEach((c) => {
      const key = c.participante_id
        ? `part:${c.participante_id}`
        : `equipo:${c.equipo_id || "sin-equipo"}`;
      if (!grupos.has(key)) {
        grupos.set(key, {
          participanteId: c.participante_id || null,
          equipoId: c.equipo_id || null,
          capturas: [],
        });
      }
      const grupo = grupos.get(key);
      if (grupo) grupo.capturas.push(c);
    });

    let gruposArr = Array.from(grupos.entries()).map(([key, g]) => {
      const totalPuntos = g.capturas.reduce((sum, c) => sum + (c.puntos ?? 0), 0);
      return { key, ...g, totalPuntos };
    });

    if (tab === "pendientes") {
      gruposArr.sort((a, b) => b.capturas.length - a.capturas.length);
    } else {
      gruposArr.sort((a, b) => b.totalPuntos - a.totalPuntos);
    }

    return (
      <Card>
        <Accordion type="multiple" className="w-full px-4">
          {gruposArr.map((g) => {
            const equipoNombre = getEquipo(g.equipoId)?.nombre || "—";
            const participanteData = getParticipante(g.participanteId);
            const isMarlinGroup = getTorneo(g.capturas[0]?.torneo_id)?.modalidad === "MARLIN";
            const tituloPrincipal = participanteData?.nombre || equipoNombre;
            const subtitulo = participanteData?.nombre ? equipoNombre : "Sin participante asignado";
            return (
              <AccordionItem key={g.key} value={g.key}>
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3 flex-1 text-left">
                    <User className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate">{tituloPrincipal}</div>
                      <div className="text-xs text-muted-foreground truncate">{subtitulo}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 mr-2">
                      <Badge variant="secondary">
                        {g.capturas.length} {g.capturas.length === 1 ? "captura" : "capturas"}
                      </Badge>
                      {tab === "aprobadas" && !isMarlinGroup && (
                        <Badge className="bg-primary text-primary-foreground">
                          {formatPuntos(g.totalPuntos, getTorneo(g.capturas[0]?.torneo_id)?.modalidad)} pts
                        </Badge>
                      )}
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Especie</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead className="hidden md:table-cell">Fecha y hora</TableHead>
                        <TableHead className="text-right">Resultado</TableHead>
                        <TableHead className="w-8"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {g.capturas.map((captura) => (
                        <TableRow
                          key={captura.id}
                          className="cursor-pointer"
                          onClick={() => handleRowClick(captura, tab)}
                        >
                          <TableCell className="font-medium">{captura.especie}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">{captura.tipo}</Badge>
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-muted-foreground">
                            {formatFecha(captura.created_at)}
                          </TableCell>
                          <TableCell className="text-right">
                            <span className="font-semibold text-primary">
                              {isMarlinGroup && captura.tipo === "PESAJE"
                                ? `${getMarlinPesoKg(captura).toFixed(1)} kg`
                                : `${formatPuntos(captura.puntos, getTorneo(captura.torneo_id)?.modalidad)} pts`}
                            </span>
                          </TableCell>
                          <TableCell>
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </Card>
    );
  };

  const renderCapturaTable = (capturas: any[], tab: "pendientes" | "aprobadas" | "rechazadas", emptyIcon: React.ReactNode, emptyTitle: string) => {
    if (capturas.length === 0) {
      return (
        <Card>
          <CardContent className="py-12 text-center">
            {emptyIcon}
            <h3 className="text-xl font-semibold mb-2">{emptyTitle}</h3>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Especie</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="hidden md:table-cell">Equipo</TableHead>
              <TableHead className="hidden lg:table-cell">Participante</TableHead>
              <TableHead className="hidden md:table-cell">Fecha y hora</TableHead>
              <TableHead className="text-right">
                {tab === "rechazadas" ? "Motivo" : "Resultado"}
              </TableHead>
              <TableHead className="w-8"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {capturas.map((captura) => (
              <TableRow
                key={captura.id}
                className="cursor-pointer"
                onClick={() => handleRowClick(captura, tab)}
              >
                <TableCell className="font-medium">{captura.especie}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-xs">{captura.tipo}</Badge>
                </TableCell>
                <TableCell className="hidden md:table-cell text-muted-foreground">
                  {getEquipo(captura.equipo_id)?.nombre || "—"}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-muted-foreground">
                  {getParticipante(captura.participante_id)?.nombre || "—"}
                </TableCell>
                <TableCell className="hidden md:table-cell text-muted-foreground">
                  {formatFecha(captura.created_at)}
                </TableCell>
                <TableCell className="text-right">
                  {tab === "rechazadas" ? (
                    <span className="text-sm text-muted-foreground truncate max-w-[120px] inline-block">
                      {captura.motivo_rechazo?.slice(0, 30) || "—"}
                      {captura.motivo_rechazo && captura.motivo_rechazo.length > 30 ? "…" : ""}
                    </span>
                  ) : (
                    <span className="font-semibold text-primary">
                      {getTorneo(captura.torneo_id)?.modalidad === "MARLIN" && captura.tipo === "PESAJE"
                        ? `${getMarlinPesoKg(captura).toFixed(1)} kg`
                        : `${formatPuntos(captura.puntos, getTorneo(captura.torneo_id)?.modalidad)} pts`}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    );
  };

  if (loading && torneos.length === 0) {
    return (
      <Layout>
        <div className="container py-8">
          <p className="text-center text-muted-foreground">Cargando capturas...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold mb-2">Panel de Jueceo</h1>
            <p className="text-muted-foreground">Revisa, aprueba o rechaza las capturas reportadas</p>
          </div>
          <div className="w-full md:w-72">
            <Select value={selectedTorneoId} onValueChange={setSelectedTorneoId}>
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar torneo" />
              </SelectTrigger>
              <SelectContent>
                {torneos.filter(t => (isTestMode() ? t.id === getTestTorneoId() : (t.activo && !t.finalizado && !t.es_prueba))).map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Resumen Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pendientes</CardTitle>
              <Clock className="h-4 w-4 text-warning" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">{capturasReportadas.length}</div>
              <p className="text-xs text-muted-foreground">Esperando revisión</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Aprobadas</CardTitle>
              <CheckCircle className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">{capturasPublicadas.length}</div>
              <p className="text-xs text-muted-foreground">Publicadas en leaderboard</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rechazadas</CardTitle>
              <XCircle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{capturasRechazadas.length}</div>
              <p className="text-xs text-muted-foreground">No cumplieron requisitos</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs con capturas */}
        <Tabs defaultValue="pendientes" className="space-y-4">
          <TabsList>
            <TabsTrigger value="pendientes">
              Pendientes
              {capturasReportadas.length > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {capturasReportadas.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="aprobadas">Aprobadas</TabsTrigger>
            <TabsTrigger value="rechazadas">Rechazadas</TabsTrigger>
            <TabsTrigger value="preview">
              <Eye className="h-4 w-4 mr-1" />
              Vista previa Leaderboard
            </TabsTrigger>
          </TabsList>

          <TabsContent value="preview">
            {selectedTorneoId && selectedTorneoId !== "todos" ? (
              <LeaderboardPreview
                torneoId={selectedTorneoId}
                modalidad={getTorneo(selectedTorneoId)?.modalidad}
                isJuez={isJuez}
              />
            ) : (
              <Card><CardContent className="py-12 text-center text-muted-foreground">Selecciona un torneo activo.</CardContent></Card>
            )}
          </TabsContent>



          <TabsContent value="pendientes">
            {renderCapturasAgrupadas(
              capturasReportadas,
              "pendientes",
              <Trophy className="h-16 w-16 mx-auto text-muted-foreground mb-4" />,
              "No hay capturas pendientes"
            )}
          </TabsContent>

          <TabsContent value="aprobadas" className="space-y-4">
            <div className="flex justify-end">
              <Button
                onClick={() => setManualOpen(true)}
                disabled={selectedTorneoId === "todos"}
                title={selectedTorneoId === "todos" ? "Selecciona un torneo primero" : ""}
              >
                <Plus className="h-4 w-4 mr-2" />
                Captura manual
              </Button>
            </div>
            {renderCapturasAgrupadas(
              capturasPublicadas,
              "aprobadas",
              <CheckCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />,
              "No hay capturas aprobadas"
            )}
          </TabsContent>

          <TabsContent value="rechazadas">
            {renderCapturaTable(
              capturasRechazadas,
              "rechazadas",
              <XCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />,
              "No hay capturas rechazadas"
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Detail Dialog */}
      {selectedCaptura && (detailTab === "pendientes" || detailTab === "rechazadas") && (
        <Dialog open={!!selectedCaptura} onOpenChange={handleDetailClose}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {detailTab === "rechazadas" ? "Reconsiderar Captura Rechazada" : "Revisar Captura"}
                {detailTab === "rechazadas" && <Badge variant="destructive">Rechazada</Badge>}
              </DialogTitle>
            </DialogHeader>
            {detailTab === "rechazadas" && selectedCaptura.motivo_rechazo && (
              <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/20">
                <p className="text-sm font-medium mb-1">Motivo del rechazo previo:</p>
                <p className="text-sm text-muted-foreground">{selectedCaptura.motivo_rechazo}</p>
                <p className="text-xs text-muted-foreground mt-2 italic">
                  Si fue un error, puedes aprobarla manualmente abajo.
                </p>
              </div>
            )}
            <CapturaReview
              captura={selectedCaptura}
              equipo={getEquipo(selectedCaptura.equipo_id)}
              participante={getParticipante(selectedCaptura.participante_id)}
              torneo={getTorneo(selectedCaptura.torneo_id)}
              onSuccess={handleSuccess}
              embedded
            />
          </DialogContent>
        </Dialog>
      )}

      {selectedCaptura && detailTab === "aprobadas" && (
        <Dialog open={!!selectedCaptura} onOpenChange={handleDetailClose}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {selectedCaptura.especie}
                <Badge variant="outline">{selectedCaptura.tipo}</Badge>
                <Badge className="bg-success">Aprobada</Badge>
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <CapturaMediaGallery
                capturaId={selectedCaptura.id}
                primaryMediaUrl={selectedCaptura.media_url}
                allowUpload
                capturaCreatedAt={selectedCaptura.created_at}
              />


              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Equipo</p>
                  <p className="font-semibold">{getEquipo(selectedCaptura.equipo_id)?.nombre}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Participante</p>
                  <p className="font-semibold">{getParticipante(selectedCaptura.participante_id)?.nombre || "—"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Torneo</p>
                  <p className="font-semibold">{getTorneo(selectedCaptura.torneo_id)?.nombre}</p>
                </div>
              </div>

              {(() => {
                const torneoSel = getTorneo(selectedCaptura.torneo_id);
                const isSabaloSel = torneoSel?.modalidad === 'SABALO';
                return (
              <div className="grid grid-cols-2 gap-4">
                {selectedCaptura.tipo === "PESAJE" && isSabaloSel && (
                  <>
                    <div className="flex items-center gap-2">
                      <Weight className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Peso</p>
                        <p className="font-semibold">
                          {selectedCaptura.peso_kg != null
                            ? `${Math.floor(Number(selectedCaptura.peso_kg))} kg`
                            : "-"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Ruler className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Largo / Contorno</p>
                        <p className="font-semibold">
                          {selectedCaptura.largo_cm ?? "-"} cm / {selectedCaptura.contorno_cm ?? "-"} cm
                        </p>
                      </div>
                    </div>
                    {selectedCaptura.liberado && (
                      <div className="col-span-2 text-sm">
                        <span className="inline-flex items-center rounded-md bg-success/15 text-success px-2 py-1 font-medium">
                          Liberado con éxito (+100 pts)
                        </span>
                      </div>
                    )}
                  </>
                )}
                {selectedCaptura.tipo === "PESAJE" && !isSabaloSel && (
                  <>
                    <div className="flex items-center gap-2">
                      <Weight className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Peso</p>
                        <p className="font-semibold">
                          {selectedCaptura.peso_kg != null
                            ? `${Number(selectedCaptura.peso_kg).toFixed(1)} kg`
                            : selectedCaptura.peso_lb != null
                              ? `${(Number(selectedCaptura.peso_lb) / 2.20462).toFixed(1)} kg`
                              : "-"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Ruler className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Longitud</p>
                        <p className="font-semibold">{selectedCaptura.longitud_in ?? "-"}"</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Ruler className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Largo / Ancho</p>
                        <p className="font-semibold">
                          {selectedCaptura.largo_cm ?? "-"} cm / {selectedCaptura.contorno_cm ?? "-"} cm
                        </p>
                      </div>
                    </div>
                  </>
                )}
                {!(selectedCaptura.tipo === "PESAJE" && !isSabaloSel) && (
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Puntos</p>
                      <p className="font-semibold text-primary">{formatPuntos(selectedCaptura.puntos, torneoSel?.modalidad)} pts</p>
                    </div>
                  </div>
                )}

                {selectedCaptura.tag && (
                  <div>
                    <Badge className="bg-success">TAG</Badge>
                  </div>
                )}
              </div>
                );
              })()}

              {selectedCaptura.comentario_juez && (
                <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
                  <p className="text-sm font-medium mb-1">Comentario del juez:</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{selectedCaptura.comentario_juez}</p>
                </div>
              )}





              <p className="text-xs text-muted-foreground">
                Reportada: {new Date(selectedCaptura.created_at).toLocaleDateString('es-ES', {
                  year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
                })}
              </p>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <CapturaManualDialog
        open={manualOpen}
        onOpenChange={setManualOpen}
        torneo={getTorneo(selectedTorneoId) || torneos.find(t => t.activo && !t.finalizado)}
        onSuccess={fetchData}
      />
    </Layout>
  );
};

export default Jueceo;
