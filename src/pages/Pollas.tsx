import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { DollarSign, Users, TrendingUp, Trophy, Wifi, WifiOff } from "lucide-react";

interface PollaStats {
  id: string;
  nombre: string;
  descripcion: string | null;
  monto: number;
  totalAcumulado: number;
  equiposCount: number;
  equipos: { nombre: string; capitan: string }[];
}

const Pollas = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pollasStats, setPollasStats] = useState<PollaStats[]>([]);
  const [isRealtime, setIsRealtime] = useState(true);
  const [torneoActivo, setTorneoActivo] = useState<{ id: string; nombre: string } | null>(null);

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
    // Check if user has a paid inscription OR is staff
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
      setupRealtimeSubscription(torneo.id);
    }
  };

  const fetchPollasStats = async (torneoId: string) => {
    // Get all active pollas
    const { data: pollas } = await supabase
      .from("pollas")
      .select("id, nombre, descripcion, monto")
      .eq("activa", true)
      .order("monto", { ascending: false });

    if (!pollas) return;

    // Get inscripcion_pollas with equipment info for this tournament
    const { data: inscripcionPollas } = await supabase
      .from("inscripcion_pollas")
      .select(`
        polla_id,
        aporte,
        inscripcion:inscripciones!inner(
          torneo_id,
          estado_pago,
          equipo:equipos(nombre, capitan)
        )
      `)
      .eq("estado", "activa");

    const stats: PollaStats[] = pollas.map(polla => {
      // Filter inscriptions for this polla in the active tournament with PAGADO status
      const inscripcionesPolla = inscripcionPollas?.filter(ip => 
        ip.polla_id === polla.id && 
        (ip.inscripcion as any)?.torneo_id === torneoId &&
        (ip.inscripcion as any)?.estado_pago === "PAGADO"
      ) || [];

      const totalAcumulado = inscripcionesPolla.reduce((sum, ip) => sum + ip.aporte, 0);
      const equipos = inscripcionesPolla.map(ip => ({
        nombre: (ip.inscripcion as any)?.equipo?.nombre || "Equipo",
        capitan: (ip.inscripcion as any)?.equipo?.capitan || "Sin capitán"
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
  };

  const setupRealtimeSubscription = (torneoId: string) => {
    const channel = supabase
      .channel('pollas-stats')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inscripcion_pollas' },
        () => {
          fetchPollasStats(torneoId);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inscripciones' },
        () => {
          fetchPollasStats(torneoId);
        }
      )
      .subscribe((status) => {
        setIsRealtime(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  };

  // Calculate total across all pollas
  const totalGeneral = pollasStats.reduce((sum, p) => sum + p.totalAcumulado, 0);
  const totalEquiposUnicos = new Set(pollasStats.flatMap(p => p.equipos.map(e => e.nombre))).size;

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
          </div>
        </div>
      </Layout>
    );
  }

  if (!user) {
    return (
      <Layout>
        <div className="container py-16 text-center">
          <Trophy className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold mb-2">Acceso Restringido</h1>
          <p className="text-muted-foreground mb-4">
            Debes iniciar sesión para ver las estadísticas de pollas.
          </p>
          <button
            onClick={() => navigate("/auth")}
            className="bg-primary text-primary-foreground px-6 py-2 rounded-lg hover:opacity-90"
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
        <div className="container py-16 text-center">
          <Users className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold mb-2">Solo Participantes</h1>
          <p className="text-muted-foreground mb-4">
            Esta sección es exclusiva para participantes con inscripción pagada.
          </p>
          <button
            onClick={() => navigate("/inscripcion")}
            className="bg-primary text-primary-foreground px-6 py-2 rounded-lg hover:opacity-90"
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
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Tablero de Pollas</h1>
            {torneoActivo && (
              <p className="text-muted-foreground">{torneoActivo.nombre}</p>
            )}
          </div>
          <Badge 
            variant={isRealtime ? "default" : "secondary"} 
            className="w-fit flex items-center gap-1"
          >
            {isRealtime ? (
              <>
                <Wifi className="h-3 w-3" />
                Tiempo Real
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" />
                Sin conexión
              </>
            )}
          </Badge>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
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

          <Card>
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

          <Card>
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

        {/* Pollas Detail Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {pollasStats.map((polla) => (
            <Card key={polla.id} className="flex flex-col">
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
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {polla.equipos.map((equipo, idx) => (
                        <div 
                          key={idx} 
                          className="flex items-center justify-between text-sm p-2 bg-muted/30 rounded"
                        >
                          <span className="font-medium truncate">{equipo.nombre}</span>
                          <span className="text-muted-foreground text-xs truncate ml-2">
                            {equipo.capitan}
                          </span>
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
          <Card className="py-12 text-center">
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
