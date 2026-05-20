import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, Users, Trophy, Wifi, WifiOff, RefreshCw, Medal, Fish } from "lucide-react";
import { TeamAvatar } from "@/components/leaderboard/TeamAvatar";

interface TeamRanking {
  equipoId: string;
  nombre: string;
  capitan: string;
  logo_url: string | null;
  puntos: number;
  capturas: number;
}

interface PollaLeaderboard {
  id: string;
  nombre: string;
  descripcion: string | null;
  monto: number;
  totalAcumulado: number;
  equiposCount: number;
  rankings: TeamRanking[];
}

// Especies que califican para cada tipo de polla
const MARLIN_SPECIES = ["marlin", "marlin azul", "marlin negro", "marlin rayado", "pez vela", "sailfish", "blue marlin", "black marlin", "striped marlin"];
const TUNA_SPECIES = ["atun", "atún", "tuna", "yellowfin tuna", "atún aleta amarilla", "bluefin tuna", "atún aleta azul"];

const getSpeciesFilter = (pollaNombre: string): (especie: string) => boolean => {
  const nombreLower = pollaNombre.toLowerCase();
  
  // Billfish pollas (Mamastrosa, Media, Mini) - solo Marlin
  if (nombreLower.includes("billfish") || nombreLower.includes("mamastrosa") || nombreLower.includes("media") || nombreLower.includes("mini")) {
    return (especie: string) => {
      const especieLower = especie.toLowerCase();
      return MARLIN_SPECIES.some(m => especieLower.includes(m));
    };
  }
  
  // Atún polla - solo atunes
  if (nombreLower.includes("atún") || nombreLower.includes("atun") || nombreLower.includes("tuna")) {
    return (especie: string) => {
      const especieLower = especie.toLowerCase();
      return TUNA_SPECIES.some(t => especieLower.includes(t));
    };
  }
  
  // Especies Varias - cualquier pez EXCEPTO marlin y atún
  if (nombreLower.includes("especies") || nombreLower.includes("varias")) {
    return (especie: string) => {
      const especieLower = especie.toLowerCase();
      const isMarlin = MARLIN_SPECIES.some(m => especieLower.includes(m));
      const isTuna = TUNA_SPECIES.some(t => especieLower.includes(t));
      return !isMarlin && !isTuna;
    };
  }
  
  // Default: todas las especies califican
  return () => true;
};

const Pollas = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pollasLeaderboards, setPollasLeaderboards] = useState<PollaLeaderboard[]>([]);
  const [isRealtime, setIsRealtime] = useState(true);
  const [torneoActivo, setTorneoActivo] = useState<{ id: string; nombre: string; modalidad: string } | null>(null);

  const fmtMoney = (cents: number) =>
    `$${(cents / 100).toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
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
      .select("id, nombre, modalidad")
      .eq("activo", true)
      .eq("finalizado", false)
      .maybeSingle();

    if (torneo) {
      setTorneoActivo(torneo);
      fetchPollasLeaderboards(torneo.id, torneo.modalidad);
    }
  };

  const fetchPollasLeaderboards = async (torneoId: string, modalidad: string) => {
    // Fetch pollas activas de la modalidad del torneo
    const { data: pollas } = await supabase
      .from("pollas")
      .select("id, nombre, descripcion, monto")
      .eq("activa", true)
      .eq("modalidad", modalidad)
      .order("monto", { ascending: false });

    if (!pollas) return;

    // Fetch inscripciones a pollas con datos del equipo
    const { data: inscripcionPollas } = await supabase
      .from("inscripcion_pollas")
      .select(`
        polla_id,
        aporte,
        inscripcion:inscripciones!inner(
          torneo_id,
          estado_pago,
          equipo_id,
          equipo:equipos(id, nombre, capitan, logo_url)
        )
      `)
      .eq("estado", "activa");

    // Fetch capturas validadas o publicadas del torneo
    const { data: capturas } = await supabase
      .from("capturas")
      .select("equipo_id, especie, puntos, estado")
      .eq("torneo_id", torneoId)
      .in("estado", ["VALIDADO", "PUBLICADO"]);

    const leaderboards: PollaLeaderboard[] = pollas.map(polla => {
      // Filtrar inscripciones de esta polla
      const inscripcionesPolla = inscripcionPollas?.filter(ip => 
        ip.polla_id === polla.id && 
        (ip.inscripcion as any)?.torneo_id === torneoId &&
        (ip.inscripcion as any)?.estado_pago === "PAGADO"
      ) || [];

      const totalAcumulado = inscripcionesPolla.reduce((sum, ip) => sum + ip.aporte, 0);
      
      // Obtener el filtro de especies para esta polla
      const speciesFilter = getSpeciesFilter(polla.nombre);
      
      // Calcular rankings por equipo - incluir TODOS los equipos inscritos
      const equiposMap = new Map<string, TeamRanking>();
      
      inscripcionesPolla.forEach(ip => {
        const equipo = (ip.inscripcion as any)?.equipo;
        if (!equipo) return;
        
        const equipoId = equipo.id;
        
        if (!equiposMap.has(equipoId)) {
          // Filtrar capturas de este equipo que califican para esta polla
          const capturasEquipo = capturas?.filter(c => 
            c.equipo_id === equipoId && speciesFilter(c.especie)
          ) || [];
          
          const totalPuntos = capturasEquipo.reduce((sum, c) => sum + (c.puntos || 0), 0);
          
          // Agregar TODOS los equipos inscritos, incluso sin capturas
          equiposMap.set(equipoId, {
            equipoId,
            nombre: equipo.nombre || "Equipo",
            capitan: equipo.capitan || "Sin capitán",
            logo_url: equipo.logo_url || null,
            puntos: totalPuntos,
            capturas: capturasEquipo.length
          });
        }
      });

      // Convertir a array y ordenar por puntos (descendente)
      const rankings = Array.from(equiposMap.values())
        .sort((a, b) => b.puntos - a.puntos);

      return {
        id: polla.id,
        nombre: polla.nombre,
        descripcion: polla.descripcion,
        monto: polla.monto,
        totalAcumulado,
        equiposCount: rankings.length,
        rankings
      };
    });

    setPollasLeaderboards(leaderboards);
    setLastUpdated(new Date());
  };

  // Realtime + fallback polling
  useEffect(() => {
    if (!torneoActivo?.id) return;

    let pollIntervalId: number | null = null;
    const startPolling = () => {
      if (pollIntervalId) return;
      pollIntervalId = window.setInterval(() => {
        fetchPollasLeaderboards(torneoActivo.id, torneoActivo.modalidad);
      }, 15000);
    };
    const stopPolling = () => {
      if (pollIntervalId) {
        clearInterval(pollIntervalId);
        pollIntervalId = null;
      }
    };

    const refreshNow = () => fetchPollasLeaderboards(torneoActivo.id, torneoActivo.modalidad);
    const handleVisibility = () => {
      if (!document.hidden) refreshNow();
    };

    refreshNow();
    window.addEventListener("focus", refreshNow);
    document.addEventListener("visibilitychange", handleVisibility);

    const channel = supabase
      .channel("pollas-leaderboard")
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
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "capturas" },
        refreshNow
      )
      .subscribe((status) => {
        const subscribed = status === "SUBSCRIBED";
        setIsRealtime(subscribed);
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

  const totalGeneral = pollasLeaderboards.reduce((sum, p) => sum + p.totalAcumulado, 0);
  const totalEquiposUnicos = new Set(pollasLeaderboards.flatMap(p => p.rankings.map(r => r.equipoId))).size;

  const getMedalColor = (rank: number) => {
    switch (rank) {
      case 1: return "text-amber-500";
      case 2: return "text-slate-400";
      case 3: return "text-amber-700";
      default: return "text-muted-foreground";
    }
  };

  const getRankBadge = (rank: number) => {
    if (rank <= 3) {
      return (
        <Medal className={`h-5 w-5 ${getMedalColor(rank)}`} />
      );
    }
    return (
      <span className="text-sm font-bold text-muted-foreground w-5 text-center">
        {rank}
      </span>
    );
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
            Debes iniciar sesión para ver el leaderboard de pollas.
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
            <h1 className="text-3xl font-bold">Leaderboard de Pollas</h1>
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
              onClick={() => torneoActivo?.id && fetchPollasLeaderboards(torneoActivo.id, torneoActivo.modalidad)}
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
              <div className="text-2xl font-bold">{pollasLeaderboards.length}</div>
              <p className="text-xs text-muted-foreground">
                Categorías con rankings
              </p>
            </CardContent>
          </Card>

          <Card className="hover-scale">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Equipos Compitiendo</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalEquiposUnicos}</div>
              <p className="text-xs text-muted-foreground">
                Equipos en pollas activas
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Pollas Leaderboard Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {pollasLeaderboards.map((polla, index) => (
            <Card key={polla.id} className="flex flex-col animate-fade-in hover-scale" style={{ animationDelay: `${index * 100}ms` }}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{polla.nombre}</CardTitle>
                  <Badge variant="outline">${polla.monto.toLocaleString()}</Badge>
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

                {/* Leaderboard Rankings - Mostrar TODOS los equipos inscritos */}
                <div className="space-y-2">
                  <h4 className="text-sm font-medium flex items-center gap-1">
                    <Trophy className="h-4 w-4" />
                    Ranking
                  </h4>
                  {polla.rankings.length > 0 ? (
                    <div className="max-h-80 overflow-y-auto space-y-2">
                      {polla.rankings.map((team, idx) => (
                        <div 
                          key={team.equipoId} 
                          className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${
                            idx < 3 
                              ? "bg-gradient-to-r from-muted/80 to-muted/30 border border-muted-foreground/10" 
                              : "bg-muted/30 hover:bg-muted/50"
                          }`}
                        >
                          {/* Rank */}
                          <div className="flex-shrink-0">
                            {getRankBadge(idx + 1)}
                          </div>
                          
                          {/* Avatar */}
                          <TeamAvatar
                            logoUrl={team.logo_url}
                            teamName={team.nombre}
                            size="sm"
                            showBorder={idx < 3}
                            rank={idx + 1}
                          />
                          
                          {/* Team Info */}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{team.nombre}</p>
                            <p className="text-xs text-muted-foreground truncate">{team.capitan}</p>
                          </div>
                          
                          {/* Points & Catches */}
                          <div className="text-right flex-shrink-0">
                            <p className="font-bold text-primary">{team.puntos}</p>
                            <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
                              <Fish className="h-3 w-3" />
                              {team.capturas}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-4 text-muted-foreground text-sm">
                      Sin equipos inscritos
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {pollasLeaderboards.length === 0 && (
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
