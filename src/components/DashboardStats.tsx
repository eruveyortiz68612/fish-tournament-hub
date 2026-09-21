import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Trophy, Clock, TrendingUp, Fish, Scale } from "lucide-react";
import { useAppBootstrap } from "@/context/AppBootstrapContext";

interface Stats {
  equiposInscritos: number | string;
  participantesInscritos: number | string;
  capturasTotales: number | string;
  capturasPendientes: number | string;
  capturasValidadas: number | string;
  marlinsLiberados: number | string;
  marlinsBascula: number | string;
  pezVelaLiberados: number | string;
  dorados: number | string;
  atunes: number | string;
  wahoos: number | string;
  marlinsLiberadosTag: number | string;
  pezVelaLiberadosTag: number | string;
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
  const { torneoActivo, torneoModalidad, isOnline } = useAppBootstrap();

  const [stats, setStats] = useState<Stats>({
    equiposInscritos: "—",
    participantesInscritos: "—",
    capturasTotales: "—",
    capturasPendientes: "—",
    capturasValidadas: "—",
    marlinsLiberados: "—",
    marlinsBascula: "—",
    pezVelaLiberados: "—",
    dorados: "—",
    atunes: "—",
    wahoos: "—",
    marlinsLiberadosTag: "—",
    pezVelaLiberadosTag: "—",
    torneoNombre: torneoActivo?.nombre || "No hay torneo activo",
  });
  const [loading, setLoading] = useState(!!torneoActivo && isOnline);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    const torneoVigente = torneoActivo && !torneoActivo.finalizado ? torneoActivo : null;

    if (!torneoVigente) {
      setStats({
        equiposInscritos: 0,
        participantesInscritos: 0,
        capturasTotales: 0,
        capturasPendientes: 0,
        capturasValidadas: 0,
        marlinsLiberados: 0,
        marlinsBascula: 0,
        pezVelaLiberados: 0,
        dorados: 0,
        atunes: 0,
        wahoos: 0,
        marlinsLiberadosTag: 0,
        pezVelaLiberadosTag: 0,
        torneoNombre: "No hay torneo activo",
      });
      setLoading(false);
      return;
    }

    // Set torneo name immediately
    setStats(prev => ({ ...prev, torneoNombre: torneoVigente.nombre }));

    if (!isOnline) {
      // Offline — show placeholders, no fetch
      setStats({
        equiposInscritos: "—",
        participantesInscritos: "—",
        capturasTotales: "—",
        capturasPendientes: "—",
        capturasValidadas: "—",
        marlinsLiberados: "—",
        marlinsBascula: "—",
        pezVelaLiberados: "—",
        dorados: "—",
        atunes: "—",
        wahoos: "—",
        marlinsLiberadosTag: "—",
        pezVelaLiberadosTag: "—",
        torneoNombre: torneoVigente.nombre,
      });
      setLoading(false);
      return;
    }

    fetchStats(torneoVigente.id, torneoVigente.nombre);

    // Realtime only if online
    channelRef.current = supabase
      .channel('dashboard-stats-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'equipos' }, () => fetchStats(torneoVigente.id, torneoVigente.nombre))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'capturas' }, () => fetchStats(torneoVigente.id, torneoVigente.nombre))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'participantes' }, () => fetchStats(torneoVigente.id, torneoVigente.nombre))
      .subscribe();

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [torneoActivo?.id, torneoActivo?.finalizado, isOnline]);

  const fetchStats = async (torneoId: string, torneoNombre: string) => {
    try {
      const result = await withTimeout(
        (async () => await (supabase as any).rpc("get_torneo_stats", { _torneo_id: torneoId }))(),
        8000,
        { data: null, error: null } as any
      );

      const row = Array.isArray(result?.data) ? result.data[0] : null;

      setStats({
        equiposInscritos: row?.equipos_inscritos ?? "—",
        participantesInscritos: row?.participantes_inscritos ?? "—",
        capturasTotales: row?.capturas_totales ?? "—",
        capturasPendientes: row?.capturas_pendientes ?? "—",
        capturasValidadas: row?.capturas_validadas ?? "—",
        marlinsLiberados: row?.marlins_liberados ?? "—",
        marlinsBascula: row?.marlins_bascula ?? "—",
        pezVelaLiberados: row?.pez_vela_liberados ?? "—",
        dorados: row?.dorados ?? "—",
        atunes: row?.atunes ?? "—",
        wahoos: row?.wahoos ?? "—",
        marlinsLiberadosTag: row?.marlins_liberados_tag ?? "—",
        pezVelaLiberadosTag: row?.pez_vela_liberados_tag ?? "—",
        torneoNombre,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
      setStats(prev => ({ ...prev, torneoNombre }));
    } finally {
      setLoading(false);
    }
  };

  const isJunior = torneoModalidad === "JUNIOR";

  const statCards = [
    isJunior
      ? {
          title: "Participantes Inscritos",
          value: stats.participantesInscritos,
          icon: Users,
          description: "Niños activos en competencia",
          color: "text-blue-600",
          bgColor: "bg-blue-50",
        }
      : {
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

  const especieCards = [
    { title: "Marlines liberados", value: stats.marlinsLiberados, tag: stats.marlinsLiberadosTag, icon: Fish, color: "text-sky-600", bgColor: "bg-sky-50" },
    { title: "Marlines en báscula", value: stats.marlinsBascula, tag: null, icon: Scale, color: "text-indigo-600", bgColor: "bg-indigo-50" },
    { title: "Pez Vela liberados", value: stats.pezVelaLiberados, tag: stats.pezVelaLiberadosTag, icon: Fish, color: "text-cyan-600", bgColor: "bg-cyan-50" },
    { title: "Dorados", value: stats.dorados, tag: null, icon: Fish, color: "text-amber-600", bgColor: "bg-amber-50" },
    { title: "Atunes", value: stats.atunes, tag: null, icon: Fish, color: "text-rose-600", bgColor: "bg-rose-50" },
    { title: "Wahoos", value: stats.wahoos, tag: null, icon: Fish, color: "text-emerald-600", bgColor: "bg-emerald-50" },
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

      {!isJunior && torneoModalidad !== "SABALO" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 border-b border-border pb-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Fish className="h-5 w-5 text-primary" />
            </div>
            <h4 className="text-base font-semibold uppercase tracking-wider">Capturas por especie</h4>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {especieCards.map((item) => (
              <Card key={item.title} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 flex flex-col min-h-[110px]">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-3xl font-bold leading-none">{item.value}</span>
                      {item.tag !== null && (
                        <p className={`text-[11px] font-semibold mt-1 ${item.color}`}>{item.tag} con TAG</p>
                      )}
                    </div>
                    <item.icon className={`h-4 w-4 ${item.color} opacity-70`} />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide leading-snug mt-auto pt-2">
                    {item.title}
                  </p>
                  <div className={`mt-2 w-6 h-0.5 rounded-full ${item.bgColor}`}>
                    <div className={`h-full w-full rounded-full ${item.color.replace("text-", "bg-")} opacity-60`} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="text-center text-[10px] uppercase tracking-tight text-muted-foreground/60">
            Estadísticas actualizadas en tiempo real
          </p>
        </div>
      )}
    </div>
  );
};
