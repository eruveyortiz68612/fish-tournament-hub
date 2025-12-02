import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Trophy, Clock, TrendingUp } from "lucide-react";

interface Stats {
  equiposInscritos: number;
  capturasTotales: number;
  capturasPendientes: number;
  capturasValidadas: number;
  torneoNombre: string;
}

export const DashboardStats = () => {
  const [stats, setStats] = useState<Stats>({
    equiposInscritos: 0,
    capturasTotales: 0,
    capturasPendientes: 0,
    capturasValidadas: 0,
    torneoNombre: "",
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();

    // Suscripción a cambios en tiempo real
    const channel = supabase
      .channel('dashboard-stats-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'equipos'
        },
        () => fetchStats()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'capturas'
        },
        () => fetchStats()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchStats = async () => {
    try {
      // Obtener el torneo activo
      const { data: torneoActivo } = await supabase
        .from("torneos")
        .select("id, nombre")
        .eq("activo", true)
        .eq("finalizado", false)
        .maybeSingle();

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

      // Obtener equipos inscritos en el torneo activo
      const { data: inscripciones } = await supabase
        .from("inscripciones")
        .select("equipo_id")
        .eq("torneo_id", torneoActivo.id)
        .eq("estado_pago", "PAGADO");

      const equiposCount = inscripciones?.length || 0;

      // Obtener capturas totales del torneo activo
      const { count: capturasTotal } = await supabase
        .from("capturas")
        .select("*", { count: "exact", head: true })
        .eq("torneo_id", torneoActivo.id);

      // Obtener capturas pendientes del torneo activo
      const { count: capturasPendientes } = await supabase
        .from("capturas")
        .select("*", { count: "exact", head: true })
        .eq("torneo_id", torneoActivo.id)
        .in("estado", ["REPORTADO", "EN_BASCULA"]);

      // Obtener capturas validadas del torneo activo
      const { count: capturasValidadas } = await supabase
        .from("capturas")
        .select("*", { count: "exact", head: true })
        .eq("torneo_id", torneoActivo.id)
        .in("estado", ["VALIDADO", "PUBLICADO"]);

      setStats({
        equiposInscritos: equiposCount,
        capturasTotales: capturasTotal || 0,
        capturasPendientes: capturasPendientes || 0,
        capturasValidadas: capturasValidadas || 0,
        torneoNombre: torneoActivo.nombre,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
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
