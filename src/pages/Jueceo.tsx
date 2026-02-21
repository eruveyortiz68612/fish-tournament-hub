import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { CapturaReview } from "@/components/jueceo/CapturaReview";
import { Trophy, CheckCircle, XCircle, Clock } from "lucide-react";

const Jueceo = () => {
  const [capturasReportadas, setCapturasReportadas] = useState<any[]>([]);
  const [capturasPublicadas, setCapturasPublicadas] = useState<any[]>([]);
  const [capturasRechazadas, setCapturasRechazadas] = useState<any[]>([]);
  const [equipos, setEquipos] = useState<any[]>([]);
  const [torneos, setTorneos] = useState<any[]>([]);
  const [selectedTorneoId, setSelectedTorneoId] = useState<string>("todos");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAccess();
    fetchTorneos();
  }, []);

  useEffect(() => {
    if (torneos.length > 0 || selectedTorneoId === "todos") {
      fetchData();
    }
  }, [selectedTorneoId, torneos]);

  const checkAccess = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Debes iniciar sesión");
      return;
    }

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const hasAccess = roles?.some(r => 
      r.role === "JUEZ" || r.role === "OPERACIONES" || r.role === "ADMIN"
    );
    
    if (!hasAccess) {
      toast.error("No tienes permisos para acceder a esta página");
    }
  };

  const fetchTorneos = async () => {
    const { data } = await supabase.from("torneos").select("id, nombre, activo, finalizado");
    if (data) {
      setTorneos(data);
      const activo = data.find(t => t.activo && !t.finalizado);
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

      const [capturasData, equiposData] = await Promise.all([
        capturasQ,
        supabase.from("equipos").select("id, nombre"),
      ]);

      if (capturasData.data) {
        setCapturasReportadas(capturasData.data.filter(c => c.estado === "REPORTADO"));
        setCapturasPublicadas(capturasData.data.filter(c => c.estado === "PUBLICADO"));
        setCapturasRechazadas(capturasData.data.filter(c => c.estado === "RECHAZADO"));
      }
      
      setEquipos(equiposData.data || []);
    } catch (error) {
      toast.error("Error al cargar datos");
    } finally {
      setLoading(false);
    }
  };

  const getEquipo = (equipoId: string) => equipos.find(e => e.id === equipoId);
  const getTorneo = (torneoId: string) => torneos.find(t => t.id === torneoId);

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
                <SelectItem value="todos">Todos los torneos</SelectItem>
                {torneos.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    <span className="flex items-center gap-2">
                      {t.nombre}
                      {t.activo && !t.finalizado ? (
                        <Badge variant="default" className="ml-1 text-xs">Activo</Badge>
                      ) : (
                        <Badge variant="secondary" className="ml-1 text-xs">Finalizado</Badge>
                      )}
                    </span>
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
          </TabsList>

          <TabsContent value="pendientes">
            {capturasReportadas.length > 0 ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {capturasReportadas.map((captura) => (
                  <CapturaReview
                    key={captura.id}
                    captura={captura}
                    equipo={getEquipo(captura.equipo_id)}
                    torneo={getTorneo(captura.torneo_id)}
                    onSuccess={fetchData}
                  />
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="py-12 text-center">
                  <Trophy className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-xl font-semibold mb-2">No hay capturas pendientes</h3>
                  <p className="text-muted-foreground">
                    Todas las capturas han sido revisadas
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="aprobadas">
            {capturasPublicadas.length > 0 ? (
              <div className="space-y-4">
                {capturasPublicadas.map((captura) => (
                  <Card key={captura.id}>
                    <CardContent className="pt-6">
                      <div className="flex justify-between items-start">
                        <div className="space-y-2">
                          <div className="flex gap-2 items-center">
                            <h3 className="font-semibold text-lg">{captura.especie}</h3>
                            <Badge variant="outline">{captura.tipo}</Badge>
                            <Badge className="bg-success">Aprobada</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Equipo: {getEquipo(captura.equipo_id)?.nombre}
                          </p>
                          {captura.tipo === "PESAJE" && (
                            <p className="text-sm">
                              Peso: {captura.peso_lb} lb | Longitud: {captura.longitud_in}"
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold text-primary">{captura.puntos} pts</div>
                          <p className="text-xs text-muted-foreground">
                            {new Date(captura.created_at).toLocaleDateString('es-ES')}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="py-12 text-center">
                  <CheckCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-xl font-semibold mb-2">No hay capturas aprobadas</h3>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="rechazadas">
            {capturasRechazadas.length > 0 ? (
              <div className="space-y-4">
                {capturasRechazadas.map((captura) => (
                  <Card key={captura.id}>
                    <CardContent className="pt-6">
                      <div className="space-y-3">
                        <div className="flex justify-between items-start">
                          <div className="space-y-2">
                            <div className="flex gap-2 items-center">
                              <h3 className="font-semibold text-lg">{captura.especie}</h3>
                              <Badge variant="outline">{captura.tipo}</Badge>
                              <Badge variant="destructive">Rechazada</Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              Equipo: {getEquipo(captura.equipo_id)?.nombre}
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {new Date(captura.created_at).toLocaleDateString('es-ES')}
                          </p>
                        </div>
                        {captura.motivo_rechazo && (
                          <div className="p-3 bg-destructive/10 rounded-lg">
                            <p className="text-sm font-medium mb-1">Motivo del rechazo:</p>
                            <p className="text-sm text-muted-foreground">{captura.motivo_rechazo}</p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="py-12 text-center">
                  <XCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-xl font-semibold mb-2">No hay capturas rechazadas</h3>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
};

export default Jueceo;
