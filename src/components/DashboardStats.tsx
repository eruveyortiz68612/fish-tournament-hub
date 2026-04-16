import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Trophy, Clock, TrendingUp } from "lucide-react";
import { useAppBootstrap } from "@/context/AppBootstrapContext";

interface Stats {
  equiposInscritos: number | string;
  capturasTotales: number | string;
  capturasPendientes: number | string;
  capturasValidadas: number | string;
  torneoNombre: string;
}

// Timeout helper
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export const DashboardStats = () => {
  const { torneoActivo, isOnline } = useAppBootstrap();

  const [stats, setStats] = useState<Stats>({
    equiposInscritos: "—",
    capturasTotales: "—",
    capturasPendientes: "—",
    capturasValidadas: "—",
    torneoNombre: torneoActivo?.nombre || "No hay torneo activo",
  });
  const [loading, setLoading] = useState(!!torneoActivo && isOnline);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    if (!torneoActivo) {
      setStats({
        equiposInscritos: 0,
        capturasTotales: 0,
        capturasPendientes: 0,
        capturasValidadas: 0,
        torneoNombre: "No hay torneo activo",
      });
      setLoading(false);
      return;
    }

    // Set torneo name immediately
    setStats(prev => ({ ...prev, torneoNombre: torneoActivo.nombre }));

    if (!isOnline) {
      // Offline — show placeholders, no fetch
      setStats({
        equiposInscritos: "—",
        capturasTotales: "—",
        capturasPendientes: "—",
        capturasValidadas: "—",
        torneoNombre: torneoActivo.nombre,
      });
      setLoading(false);
      return;
    }

    fetchStats(torneoActivo.id, torneoActivo.nombre);

    // Realtime only if online
    channelRef.current = supabase
      .channel('dashboard-stats-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'equipos' }, () => fetchStats(torneoActivo.id, torneoActivo.nombre))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'capturas' }, () => fetchStats(torneoActivo.id, torneoActivo.nombre))
      .subscribe();

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [torneoActivo?.id, isOnline]);

  const fetchStats = async (torneoId: string, torneoNombre: string) => {
    try {
      const [inscResult, totalResult, pendResult, valResult] = await Promise.allSettled([
        withTimeout(
          (async () => await supabase.from("inscripciones").select("equipo_id").eq("torneo_id", torneoId).eq("estado_pago", "PAGADO"))(),
          8000,
          { data: null, error: null } as any
        ),
        withTimeout(
          (async () => await supabase.from("capturas").select("*", { count: "exact", head: true }).eq("torneo_id", torneoId))(),
          8000,
          { count: null, error: null } as any
        ),
        withTimeout(
          (async () => await supabase.from("capturas").select("*", { count: "exact", head: true }).eq("torneo_id", torneoId).in("estado", ["REPORTADO", "EN_BASCULA"]))(),
          8000,
          { count: null, error: null } as any
        ),
        withTimeout(
          (async () => await supabase.from("capturas").select("*", { count: "exact", head: true }).eq("torneo_id", torneoId).in("estado", ["VALIDADO", "PUBLICADO"]))(),
          8000,
          { count: null, error: null } as any
        ),
      ]);

      const inscData = inscResult.status === "fulfilled" ? (inscResult.value as any)?.data : null;
      const totalCount = totalResult.status === "fulfilled" ? (totalResult.value as any)?.count : null;
      const pendCount = pendResult.status === "fulfilled" ? (pendResult.value as any)?.count : null;
      const valCount = valResult.status === "fulfilled" ? (valResult.value as any)?.count : null;

      // Contar equipos únicos (un equipo puede tener varias inscripciones pagadas)
      const equiposUnicos = Array.isArray(inscData)
        ? new Set(inscData.map((i: any) => i.equipo_id)).size
        : "—";

      setStats({
        equiposInscritos: equiposUnicos,
        capturasTotales: totalCount ?? 0,
        capturasPendientes: pendCount ?? 0,
        capturasValidadas: valCount ?? 0,
        torneoNombre,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
      setStats(prev => ({ ...prev, torneoNombre }));
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: "Equipos Inscritos",
      value: stats.equiposInscritos,
      icon: Users,
      description: "Equipos activos en competencia",
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: "Capturas Totales",
      value: stats.capturasTotales,
      icon: Trophy,
      description: "Peces registrados en el torneo",
      color: "text-green-600",
      bgColor: "bg-green-50",
    },
    {
      title: "Capturas Pendientes",
      value: stats.capturasPendientes,
      icon: Clock,
      description: "Esperando revisión de jueces",
      color: "text-orange-600",
      bgColor: "bg-orange-50",
    },
    {
      title: "Capturas Validadas",
      value: stats.capturasValidadas,
      icon: TrendingUp,
      description: "Aprobadas y publicadas",
      color: "text-purple-600",
      bgColor: "bg-purple-50",
    },
  ];

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardHeader className="pb-3">
              <div className="h-4 bg-muted rounded w-2/3"></div>
            </CardHeader>
            <CardContent>
              <div className="h-8 bg-muted rounded w-1/2 mb-2"></div>
              <div className="h-3 bg-muted rounded w-3/4"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {stats.torneoNombre && (
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold">Estadísticas: {stats.torneoNombre}</h3>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.title} className="hover:shadow-lg transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <div className={`p-2 rounded-full ${stat.bgColor}`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold mb-1">{stat.value}</div>
              <p className="text-xs text-muted-foreground">{stat.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
