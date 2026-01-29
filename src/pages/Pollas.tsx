import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, Users, Trophy, Wifi, WifiOff, BarChart3, PieChart, RefreshCw } from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import { TeamAvatar } from "@/components/leaderboard/TeamAvatar";

interface PollaStats {
  id: string;
  nombre: string;
  descripcion: string | null;
  monto: number;
  totalAcumulado: number;
  equiposCount: number;
  equipos: { nombre: string; capitan: string; logo_url: string | null }[];
}

const CHART_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--secondary))",
  "hsl(210, 70%, 50%)",
  "hsl(150, 60%, 45%)",
  "hsl(45, 80%, 50%)",
  "hsl(280, 60%, 55%)",
  "hsl(0, 70%, 55%)",
  "hsl(190, 70%, 50%)",
];

const Pollas = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pollasStats, setPollasStats] = useState<PollaStats[]>([]);
  const [isRealtime, setIsRealtime] = useState(true);
  const [torneoActivo, setTorneoActivo] = useState<{ id: string; nombre: string } | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        checkAccess(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
        if (session?.user) {
          checkAccess(session.user.id);
        } else {
          setHasAccess(false);
          setLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const checkAccess = async (userId: string) => {
    const [inscriptionsResult, rolesResult] = await Promise.all([
      supabase
        .from("participantes")
        .select("equipo_id, equipos(inscripciones(estado_pago))")
        .eq("user_id", userId),
      supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
    ]);

    const hasPaidInscription = inscriptionsResult.data?.some(p => {
      const equipos = p.equipos as any;
      return equipos?.inscripciones?.some((i: any) => i.estado_pago === "PAGADO");
    });

    const isStaff = rolesResult.data?.some(r => 
      ["ADMIN", "FINANZAS", "JUEZ", "OPERACIONES", "MARKETING"].includes(r.role)
    );

    setHasAccess(!!hasPaidInscription || !!isStaff);
    setLoading(false);

    if (hasPaidInscription || isStaff) {
      fetchTorneoActivo();
    }
  };

  const fetchTorneoActivo = async () => {
    const { data: torneo } = await supabase
      .from("torneos")
      .select("id, nombre")
      .eq("activo", true)
      .eq("finalizado", false)
      .maybeSingle();

    if (torneo) {
      setTorneoActivo(torneo);
      fetchPollasStats(torneo.id);
    }
  };

  const fetchPollasStats = async (torneoId: string) => {
    const { data: pollas } = await supabase
      .from("pollas")
      .select("id, nombre, descripcion, monto")
      .eq("activa", true)
      .order("monto", { ascending: false });

    if (!pollas) return;

    const { data: inscripcionPollas } = await supabase
      .from("inscripcion_pollas")
      .select(`
        polla_id,
        aporte,
        inscripcion:inscripciones!inner(
          torneo_id,
          estado_pago,
          equipo:equipos(nombre, capitan, logo_url)
        )
      `)
      .eq("estado", "activa");

    const stats: PollaStats[] = pollas.map(polla => {
      const inscripcionesPolla = inscripcionPollas?.filter(ip => 
        ip.polla_id === polla.id && 
        (ip.inscripcion as any)?.torneo_id === torneoId &&
        (ip.inscripcion as any)?.estado_pago === "PAGADO"
      ) || [];

      const totalAcumulado = inscripcionesPolla.reduce((sum, ip) => sum + ip.aporte, 0);
      const equipos = inscripcionesPolla.map(ip => ({
        nombre: (ip.inscripcion as any)?.equipo?.nombre || "Equipo",
        capitan: (ip.inscripcion as any)?.equipo?.capitan || "Sin capitán",
        logo_url: (ip.inscripcion as any)?.equipo?.logo_url || null
      }));

      return {
        id: polla.id,
        nombre: polla.nombre,
        descripcion: polla.descripcion,
        monto: polla.monto,
        totalAcumulado,
        equiposCount: equipos.length,
        equipos
      };
    });

    setPollasStats(stats);
    setLastUpdated(new Date());
  };

  // Realtime + fallback polling (para cuando un bloqueador impide el websocket)
  useEffect(() => {
    if (!torneoActivo?.id) return;

    let pollIntervalId: number | null = null;
    const startPolling = () => {
      if (pollIntervalId) return;
      pollIntervalId = window.setInterval(() => {
        fetchPollasStats(torneoActivo.id);
      }, 15000);
    };
    const stopPolling = () => {
      if (pollIntervalId) {
        clearInterval(pollIntervalId);
        pollIntervalId = null;
      }
    };

    const refreshNow = () => fetchPollasStats(torneoActivo.id);
    const handleVisibility = () => {
      if (!document.hidden) refreshNow();
    };

    // Always refresh once when arriving / returning
    refreshNow();
    window.addEventListener("focus", refreshNow);
    document.addEventListener("visibilitychange", handleVisibility);

    const channel = supabase
      .channel("pollas-stats")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "inscripcion_pollas" },
        refreshNow
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "inscripciones" },
        refreshNow
      )
      .subscribe((status) => {
        const subscribed = status === "SUBSCRIBED";
        setIsRealtime(subscribed);
        // If realtime isn't connected, keep data fresh via polling.
        if (subscribed) stopPolling();
        else startPolling();
      });

    return () => {
      stopPolling();
      window.removeEventListener("focus", refreshNow);
      document.removeEventListener("visibilitychange", handleVisibility);
      supabase.removeChannel(channel);
    };
  }, [torneoActivo?.id]);

  // Chart data
  const barChartData = pollasStats.map(p => ({
    nombre: p.nombre.length > 12 ? p.nombre.substring(0, 12) + "..." : p.nombre,
    fullName: p.nombre,
    acumulado: p.totalAcumulado,
    equipos: p.equiposCount
  }));

  const pieChartData = pollasStats
    .filter(p => p.totalAcumulado > 0)
    .map(p => ({
      name: p.nombre,
      value: p.totalAcumulado
    }));

  const teamsPerPollaData = pollasStats.map(p => ({
    nombre: p.nombre.length > 12 ? p.nombre.substring(0, 12) + "..." : p.nombre,
    fullName: p.nombre,
    equipos: p.equiposCount
  }));

  const totalGeneral = pollasStats.reduce((sum, p) => sum + p.totalAcumulado, 0);
  const totalEquiposUnicos = new Set(pollasStats.flatMap(p => p.equipos.map(e => e.nombre))).size;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-background border rounded-lg p-3 shadow-lg">
          <p className="font-medium">{payload[0]?.payload?.fullName || label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name === "acumulado" ? "Acumulado" : "Equipos"}: 
              {entry.name === "acumulado" ? ` $${entry.value.toLocaleString()}` : ` ${entry.value}`}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <Layout>
        <div className="container py-8">
          <div className="space-y-4">
            <Skeleton className="h-8 w-64" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-32" />
              <Skeleton className="h-32" />
              <Skeleton className="h-32" />
            </div>
            <Skeleton className="h-80" />
          </div>
        </div>
      </Layout>
    );
  }

  if (!user) {
    return (
      <Layout>
        <div className="container py-16 text-center animate-fade-in">
          <Trophy className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold mb-2">Acceso Restringido</h1>
          <p className="text-muted-foreground mb-4">
            Debes iniciar sesión para ver las estadísticas de pollas.
          </p>
          <button
            onClick={() => navigate("/auth")}
            className="bg-primary text-primary-foreground px-6 py-2 rounded-lg hover:opacity-90 transition-opacity"
          >
            Iniciar Sesión
          </button>
        </div>
      </Layout>
    );
  }

  if (!hasAccess) {
    return (
      <Layout>
        <div className="container py-16 text-center animate-fade-in">
          <Users className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold mb-2">Solo Participantes</h1>
          <p className="text-muted-foreground mb-4">
            Esta sección es exclusiva para participantes con inscripción pagada.
          </p>
          <button
            onClick={() => navigate("/inscripcion")}
            className="bg-primary text-primary-foreground px-6 py-2 rounded-lg hover:opacity-90 transition-opacity"
          >
            Inscribirse
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-fade-in">
          <div>
            <h1 className="text-3xl font-bold">Tablero de Pollas</h1>
            {torneoActivo && (
              <p className="text-muted-foreground">{torneoActivo.nombre}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={isRealtime ? "default" : "secondary"}
              className="w-fit flex items-center gap-1"
              title={lastUpdated ? `Última actualización: ${lastUpdated.toLocaleTimeString()}` : undefined}
            >
              {isRealtime ? (
                <>
                  <Wifi className="h-3 w-3 animate-pulse" />
                  Tiempo Real
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" />
                  Actualización manual
                </>
              )}
            </Badge>
            <button
              type="button"
              onClick={() => torneoActivo?.id && fetchPollasStats(torneoActivo.id)}
              className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:opacity-90 transition-opacity"
            >
              <RefreshCw className="h-4 w-4" />
              Refrescar
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3 animate-fade-in">
          <Card className="hover-scale">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Acumulado</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">
                ${totalGeneral.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">
                Suma de todas las pollas
              </p>
            </CardContent>
          </Card>

          <Card className="hover-scale">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pollas Activas</CardTitle>
              <Trophy className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{pollasStats.length}</div>
              <p className="text-xs text-muted-foreground">
                Categorías disponibles
              </p>
            </CardContent>
          </Card>

          <Card className="hover-scale">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Equipos Participando</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalEquiposUnicos}</div>
              <p className="text-xs text-muted-foreground">
                Equipos con pollas activas
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Charts Section */}
        {pollasStats.length > 0 && (
          <div className="grid gap-6 lg:grid-cols-2 animate-fade-in">
            {/* Bar Chart - Montos Acumulados */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Montos Acumulados por Polla
                </CardTitle>
                <CardDescription>
                  Comparativa de acumulados en cada categoría
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barChartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis 
                        dataKey="nombre" 
                        tick={{ fontSize: 12 }}
                        angle={-45}
                        textAnchor="end"
                        height={60}
                        className="fill-muted-foreground"
                      />
                      <YAxis 
                        tickFormatter={(value) => `$${value.toLocaleString()}`}
                        className="fill-muted-foreground"
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar 
                        dataKey="acumulado" 
                        fill="hsl(var(--primary))" 
                        radius={[4, 4, 0, 0]}
                        name="acumulado"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Pie Chart - Distribución */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PieChart className="h-5 w-5" />
                  Distribución de Fondos
                </CardTitle>
                <CardDescription>
                  Porcentaje del total por cada polla
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  {pieChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsPieChart>
                        <Pie
                          data={pieChartData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {pieChartData.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip 
                          formatter={(value: number) => [`$${value.toLocaleString()}`, "Monto"]}
                        />
                        <Legend />
                      </RechartsPieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-muted-foreground">
                      Sin datos para mostrar
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Bar Chart - Equipos por Polla */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Participación por Polla
                </CardTitle>
                <CardDescription>
                  Número de equipos inscritos en cada categoría
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={teamsPerPollaData} layout="vertical" margin={{ top: 5, right: 30, left: 100, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis type="number" className="fill-muted-foreground" />
                      <YAxis 
                        dataKey="nombre" 
                        type="category" 
                        className="fill-muted-foreground"
                        tick={{ fontSize: 12 }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar 
                        dataKey="equipos" 
                        fill="hsl(var(--secondary))" 
                        radius={[0, 4, 4, 0]}
                        name="equipos"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Pollas Detail Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {pollasStats.map((polla, index) => (
            <Card key={polla.id} className="flex flex-col animate-fade-in hover-scale" style={{ animationDelay: `${index * 100}ms` }}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{polla.nombre}</CardTitle>
                  <Badge variant="outline">${polla.monto}</Badge>
                </div>
                {polla.descripcion && (
                  <CardDescription>{polla.descripcion}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                {/* Stats */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-3 bg-muted/50 rounded-lg">
                    <div className="text-xl font-bold text-primary">
                      ${polla.totalAcumulado.toLocaleString()}
                    </div>
                    <div className="text-xs text-muted-foreground">Acumulado</div>
                  </div>
                  <div className="text-center p-3 bg-muted/50 rounded-lg">
                    <div className="text-xl font-bold">{polla.equiposCount}</div>
                    <div className="text-xs text-muted-foreground">Equipos</div>
                  </div>
                </div>

                {/* Teams List */}
                {polla.equipos.length > 0 ? (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      Equipos Participantes
                    </h4>
                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {polla.equipos.map((equipo, idx) => (
                        <div 
                          key={idx} 
                          className="flex items-center gap-3 p-2 bg-muted/30 rounded-lg transition-colors hover:bg-muted/50"
                        >
                          <TeamAvatar
                            logoUrl={equipo.logo_url}
                            teamName={equipo.nombre}
                            size="sm"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{equipo.nombre}</p>
                            <p className="text-xs text-muted-foreground truncate">{equipo.capitan}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4 text-muted-foreground text-sm">
                    Sin equipos aún
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {pollasStats.length === 0 && (
          <Card className="py-12 text-center animate-fade-in">
            <Trophy className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">No hay pollas activas</h3>
            <p className="text-muted-foreground">
              Las pollas aparecerán aquí cuando estén disponibles.
            </p>
          </Card>
        )}
      </div>
    </Layout>
  );
};

export default Pollas;
