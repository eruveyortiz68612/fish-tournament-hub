import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trophy, Medal, Award, WifiOff, RefreshCw, AlertCircle, Fish, FileText, Clock } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import EquipoCapturasDialog from "@/components/leaderboard/EquipoCapturasDialog";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { Button } from "@/components/ui/button";
import { TeamAvatar } from "@/components/leaderboard/TeamAvatar";
import { LeaderboardBanner } from "@/components/anuncios/LeaderboardBanner";
import { CierreBasculaCountdown } from "@/components/leaderboard/CierreBasculaCountdown";
import { PrimerSabaloPanel } from "@/components/leaderboard/PrimerSabaloPanel";
import { useAppBootstrap } from "@/context/AppBootstrapContext";
import { formatPuntos } from "@/lib/sabaloWeight";
import { isTestMode, fetchTorneoVigente } from "@/lib/testMode";
import { getMarlinPesoKg, getMarlinReleasePoints, isMarlinAzul } from "@/lib/marlinRanking";

const Leaderboard = () => {
  const [equipos, setEquipos] = useState<any[]>([]);
  const [torneos, setTorneos] = useState<any[]>([]);
  const [selectedTorneo, setSelectedTorneo] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [selectedEquipo, setSelectedEquipo] = useState<any>(null);
  const [equipoCapturas, setEquipoCapturas] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [usingCache, setUsingCache] = useState(false);
  const [cacheTime, setCacheTime] = useState<string | null>(null);
  const [modalidadFilter, setModalidadFilter] = useState<string>("todos");
  const [inscripcionesMap, setInscripcionesMap] = useState<Map<string, string>>(new Map());
  const [pendientesCount, setPendientesCount] = useState(0);


  const { offline } = useAppBootstrap();
  const {
    isOnline,
    pendingSync,
    getCachedTorneos,
    getCachedLeaderboard,
    cacheTorneoData,
    cacheLeaderboardData,
  } = offline;

  useEffect(() => {
    fetchTorneos();
    fetchUserRoles();
  }, [isOnline]);

  useEffect(() => {
    if (selectedTorneo) {
      fetchLeaderboard();
    }
  }, [selectedTorneo, isOnline]);

  // Subscribe to realtime updates when online
  useEffect(() => {
    if (!isOnline || !selectedTorneo) return;

    const capturasChannel = supabase
      .channel('capturas-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'capturas',
          filter: 'estado=in.(PUBLICADO,PENDIENTE_PUBLICACION)'
        },
        () => {
          fetchLeaderboard();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(capturasChannel);
    };
  }, [selectedTorneo, isOnline]);

  const fetchTorneos = async () => {
    if (!isOnline) {
      // Load from cache
      const cachedTorneos = await getCachedTorneos();
      if (cachedTorneos.length > 0) {
        setTorneos(cachedTorneos);
        if (!selectedTorneo) {
          setSelectedTorneo(cachedTorneos[0].id);
        }
      }
      return;
    }

    let data: any[] | null = null;
    if (isTestMode()) {
      const t = await fetchTorneoVigente("*");
      data = t ? [t] : [];
    } else {
      const res = await supabase
        .from("torneos")
        .select("*")
        .eq("activo", true)
        .eq("es_prueba", false)
        .order("created_at", { ascending: false });
      data = res.data;
    }
    
    
    setTorneos(data || []);
    
    // Cache torneos for offline use
    if (data) {
      for (const torneo of data) {
        await cacheTorneoData(torneo);
      }
    }
    
    // Seleccionar el primer torneo activo por defecto si no hay selección
    if (data && data.length > 0 && !selectedTorneo) {
      setSelectedTorneo(data[0].id);
    }
  };

  const fetchUserRoles = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      
      if (data) {
        setUserRoles(data.map(r => r.role));
      }
    }
  };

  const fetchLeaderboard = async () => {
    if (!selectedTorneo) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setUsingCache(false);
    setCacheTime(null);

    if (!isOnline) {
      // Load from cache
      const cached = await getCachedLeaderboard(selectedTorneo);
      if (cached) {
        setEquipos(cached.equipos);
        setUsingCache(true);
        setCacheTime(cached.cached_at);
      }
      setLoading(false);
      return;
    }

    // Los datos del equipo se resuelven con una función pública (nombre, capitán y logo)
    // porque la ficha completa del equipo solo es legible por sus integrantes y el staff.
    const [{ data: capturasData }, { data: equiposLb }] = await Promise.all([
      supabase
        .from("capturas")
        .select(`
          *,
          torneo:torneo_id (
            nombre,
            modalidad
          )
        `)
        .eq("estado", "PUBLICADO")
        .eq("torneo_id", selectedTorneo),
      supabase.rpc("get_leaderboard_equipos", { p_torneo_id: selectedTorneo }),
    ]);

    const equiposLbMap = new Map<string, any>();
    (equiposLb || []).forEach((e: any) => {
      if (e?.id) equiposLbMap.set(e.id, e);
    });

    const data = (capturasData || []).map((c: any) => ({
      ...c,
      equipo: equiposLbMap.get(c.equipo_id) || null,
    }));

    // Conteo de pendientes de autorización (banner discreto)
    const { count: pCount } = await supabase
      .from("capturas")
      .select("id", { count: "exact", head: true })
      .eq("torneo_id", selectedTorneo)
      .eq("estado", "PENDIENTE_PUBLICACION");
    setPendientesCount(pCount || 0);


    // For Junior tournaments, fetch inscripciones to get modalidad_participacion per equipo
    const currentTorneo = torneos.find(t => t.id === selectedTorneo);
    const isJunior = currentTorneo?.modalidad === 'JUNIOR';

    // For JUNIOR: fetch participantes to map ids → names and to filter responsables out
    let participantesMap = new Map<string, { nombre: string; equipo_id: string }>();
    if (isJunior) {
      const equipoIds = Array.from(new Set((data || []).map((c: any) => c.equipo?.id).filter(Boolean)));
      if (equipoIds.length > 0) {
        const { data: partsData } = await supabase
          .from("participantes")
          .select("id, nombre, equipo_id, es_responsable")
          .in("equipo_id", equipoIds);
        (partsData || []).forEach((p: any) => {
          participantesMap.set(p.id, { nombre: p.nombre, equipo_id: p.equipo_id });
        });
      }
    }

    if (isJunior) {
      const { data: inscData } = await supabase
        .from("inscripciones")
        .select("equipo_id, modalidad_participacion")
        .eq("torneo_id", selectedTorneo);
      
      const newMap = new Map<string, string>();
      inscData?.forEach((insc: any) => {
        const val = (insc.modalidad_participacion || '').toString().trim().toLowerCase();
        if (!val) return;
        // Solo asignar si no existe ya — evita sobrescribir un valor válido con uno vacío
        if (!newMap.has(insc.equipo_id)) {
          newMap.set(insc.equipo_id, val);
        }
      });
      setInscripcionesMap(newMap);
    } else {
      setInscripcionesMap(new Map());
    }
    
    if (data) {
      const modalidadTorneo = (currentTorneo?.modalidad || '').toUpperCase();
      if (modalidadTorneo === 'MARLIN') {
        // Marlín 2026: primero los ejemplares pesados en báscula (kg), cada uno su fila.
        // Después los equipos por puntos de liberación (C&R), entren o no a esa polla.
        const pesados = (data as any[])
          .filter((c: any) => c.equipo && c.tipo === 'PESAJE' && isMarlinAzul(c.especie))
          .map((c: any) => {
            const kg = getMarlinPesoKg(c);
            return {
              id: c.id,
              equipo_id: c.equipo.id,
              nombre: c.equipo.nombre,
              capitan: c.equipo.capitan,
              logo_url: c.equipo.logo_url,
              peso_kg: Number.isFinite(kg) ? kg : 0,
              puntos: Number.isFinite(kg) ? kg : 0, // usado por la UI como valor de ranking
              tipo_valor: 'kg' as const,
              capturas: 1,
              es_ejemplar: true,
              primera_hora: (c.hora_captura || c.created_at) as string | null,
            };
          })
          .filter((r: any) => r.peso_kg > 0)
          .sort((a: any, b: any) => {
            if (b.peso_kg !== a.peso_kg) return b.peso_kg - a.peso_kg;
            if (!a.primera_hora) return 1;
            if (!b.primera_hora) return -1;
            return a.primera_hora.localeCompare(b.primera_hora);
          });

        // Liberaciones: una fila por equipo con la suma de sus puntos.
        const liberacionesMap = new Map<string, any>();
        (data as any[])
          .filter((c: any) => c.equipo && c.tipo === 'LIBERACION')
          .forEach((c: any) => {
            const pts = c.puntos != null && Number(c.puntos) > 0
              ? Number(c.puntos)
              : getMarlinReleasePoints(c.especie, !!c.tag);
            const hora = (c.hora_captura || c.created_at) as string | null;
            const prev = liberacionesMap.get(c.equipo.id);
            if (!prev) {
              liberacionesMap.set(c.equipo.id, {
                id: `liberacion:${c.equipo.id}`,
                equipo_id: c.equipo.id,
                nombre: c.equipo.nombre,
                capitan: c.equipo.capitan,
                logo_url: c.equipo.logo_url,
                peso_kg: 0,
                puntos: pts,
                tipo_valor: 'pts' as const,
                capturas: 1,
                es_ejemplar: false,
                primera_hora: hora,
              });
              return;
            }
            prev.puntos += pts;
            prev.capturas += 1;
            // Desempate por la PRIMERA liberación del equipo
            if (hora && (!prev.primera_hora || hora.localeCompare(prev.primera_hora) < 0)) {
              prev.primera_hora = hora;
            }
          });

        const liberaciones = Array.from(liberacionesMap.values())
          .filter((r: any) => r.puntos > 0)
          .sort((a: any, b: any) => {
            if (b.puntos !== a.puntos) return b.puntos - a.puntos;
            if (!a.primera_hora) return 1;
            if (!b.primera_hora) return -1;
            return a.primera_hora.localeCompare(b.primera_hora);
          });

        // Equipos inscritos sin captura alguna: aparecen una sola vez al final en 0
        const conCaptura = new Set([
          ...pesados.map((r: any) => r.equipo_id),
          ...liberaciones.map((r: any) => r.equipo_id),
        ]);
        const { data: inscritos } = await supabase
          .rpc("get_torneo_equipos_inscritos", { p_torneo_id: selectedTorneo });
        const sinPesaje = (inscritos || [])
          .filter((eq: any) => eq && !conCaptura.has(eq.id))
          .map((eq: any) => ({
            id: `equipo:${eq.id}`,
            equipo_id: eq.id,
            nombre: eq.nombre,
            capitan: eq.capitan,
            logo_url: eq.logo_url,
            peso_kg: 0,
            puntos: 0,
            tipo_valor: 'pts' as const,
            capturas: 0,
            es_ejemplar: false,
            primera_hora: null as string | null,
          }))
          .sort((a: any, b: any) => a.nombre.localeCompare(b.nombre));

        const marlinArray = [...pesados, ...liberaciones, ...sinPesaje];
        setEquipos(marlinArray);
        await cacheLeaderboardData(selectedTorneo, marlinArray);
      } else if (isJunior) {

        // Group by participante_id (fallback: by equipo if no participante_id)
        const partGroups = new Map<string, any>();

        data.forEach((captura: any) => {
          if (!captura.equipo) return;
          const partId = captura.participante_id;
          const partInfo = partId ? participantesMap.get(partId) : null;

          // Group key: participante_id if known, else fallback `equipo:<equipoId>`
          const groupKey = partInfo ? `part:${partId}` : `equipo:${captura.equipo.id}`;

          if (!partGroups.has(groupKey)) {
            partGroups.set(groupKey, {
              id: groupKey,
              participante_id: partInfo ? partId : null,
              equipo_id: captura.equipo.id,
              nombre: partInfo ? partInfo.nombre : captura.equipo.nombre,
              capitan: captura.equipo.nombre, // muestra el equipo como subtítulo
              logo_url: captura.equipo.logo_url,
              puntos: 0,
              capturas: 0,
              primera_hora: null as string | null,
            });
          }
          const g = partGroups.get(groupKey);
          g.puntos += captura.puntos || 0;
          g.capturas += 1;
          const hora = captura.hora_captura || captura.created_at;
          if (hora && (!g.primera_hora || hora < g.primera_hora)) {
            g.primera_hora = hora;
          }
        });

        const arr = Array.from(partGroups.values()).sort((a, b) => {
          if (b.puntos !== a.puntos) return b.puntos - a.puntos;
          // Desempate: hora más temprana primero
          if (!a.primera_hora) return 1;
          if (!b.primera_hora) return -1;
          return a.primera_hora.localeCompare(b.primera_hora);
        });
        setEquipos(arr);
        await cacheLeaderboardData(selectedTorneo, arr);
      } else {
        // Agrupar por equipo y sumar puntos
        const equiposMap = new Map();
        const modalidadActual = (currentTorneo?.modalidad || '').toUpperCase();
        const preSeedInscritos = modalidadActual === 'SABALO';

        // Pre-seed con TODOS los equipos inscritos (incluso sin capturas)
        if (preSeedInscritos) {

          const { data: inscritos } = await supabase
            .rpc("get_torneo_equipos_inscritos", { p_torneo_id: selectedTorneo });

          (inscritos || []).forEach((eq: any) => {
            if (!eq || equiposMap.has(eq.id)) return;
            equiposMap.set(eq.id, {
              id: eq.id,
              nombre: eq.nombre,
              capitan: eq.capitan,
              logo_url: eq.logo_url,
              puntos: 0,
              capturas: 0,
              primera_hora: null as string | null,
            });
          });
        }

        data.forEach((captura: any) => {
          if (!captura.equipo) return;
          const equipoId = captura.equipo.id;

          if (!equiposMap.has(equipoId)) {
            equiposMap.set(equipoId, {
              id: equipoId,
              nombre: captura.equipo.nombre,
              capitan: captura.equipo.capitan,
              logo_url: captura.equipo.logo_url,
              puntos: 0,
              capturas: 0,
              primera_hora: null as string | null,
            });
          }

          const equipo = equiposMap.get(equipoId);
          equipo.puntos += captura.puntos || 0;
          equipo.capturas += 1;
          const hora = captura.hora_captura || captura.created_at;
          if (hora && (!equipo.primera_hora || hora < equipo.primera_hora)) {
            equipo.primera_hora = hora;
          }
        });

        const equiposArray = Array.from(equiposMap.values())
          .sort((a, b) => {
            if (b.puntos !== a.puntos) return b.puntos - a.puntos;
            if (!a.primera_hora && !b.primera_hora) return a.nombre.localeCompare(b.nombre);
            if (!a.primera_hora) return 1;
            if (!b.primera_hora) return -1;
            return a.primera_hora.localeCompare(b.primera_hora);
          });

        setEquipos(equiposArray);
        await cacheLeaderboardData(selectedTorneo, equiposArray);
      }
    }
    
    setLoading(false);
  };

  const getRankIcon = (index: number) => {
    if (index === 0) return <Trophy className="h-5 w-5 text-warning" />;
    if (index === 1) return <Medal className="h-5 w-5 text-muted-foreground" />;
    if (index === 2) return <Award className="h-5 w-5 text-amber-600" />;
    return null;
  };

  const getRankBadge = (index: number) => {
    if (index === 0) return <Badge className="bg-warning">1º Lugar</Badge>;
    if (index === 1) return <Badge variant="secondary">2º Lugar</Badge>;
    if (index === 2) return <Badge variant="outline">3º Lugar</Badge>;
    return null;
  };

  const handleEquipoClick = async (equipo: any) => {
    setSelectedEquipo(equipo);
    
    // Fetch capturas del equipo - solo publicadas
    const { data } = await supabase
      .from("capturas")
      .select("*")
      .eq("equipo_id", equipo.equipo_id || equipo.id)
      .eq("torneo_id", selectedTorneo)
      .eq("estado", "PUBLICADO")
      .order("created_at", { ascending: false });
    setEquipoCapturas(data || []);
    setDialogOpen(true);
  };


  const formatCacheTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Filter equipos by modalidad_participacion for Junior tournaments
  const currentTorneoObj = torneos.find(t => t.id === selectedTorneo);
  const isJuniorTorneo = currentTorneoObj?.modalidad === 'JUNIOR';
  const filteredEquipos = (isJuniorTorneo && modalidadFilter !== 'todos')
    ? equipos.filter(eq => inscripcionesMap.get(eq.equipo_id || eq.id) === modalidadFilter.toLowerCase())
    : equipos;
  const esMarlinTorneo = (currentTorneoObj?.modalidad || '').toUpperCase() === 'MARLIN';
  const formatValor = (valor: number | null | undefined, tipoValor?: 'kg' | 'pts') =>
    esMarlinTorneo
      ? (tipoValor === 'pts'
          ? String(Math.round(Number(valor) || 0))
          : (Number(valor) || 0).toFixed(1))
      : formatPuntos(valor, currentTorneoObj?.modalidad);
  // Sufijo por fila: kg para ejemplares pesados, pts para liberaciones
  const sufijoValor = (fila: any) =>
    esMarlinTorneo ? (fila?.tipo_valor === 'pts' ? ' pts' : ' kg') : '';


  return (
    <Layout>
      <div className="container py-12">
        <div className="max-w-6xl mx-auto">
          <div className="mb-6">
            <LeaderboardBanner />
          </div>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div>
              <h1 className="text-4xl font-bold mb-2">Leaderboard</h1>
              <p className="text-muted-foreground">
                {usingCache ? 'Datos guardados localmente' : 'Clasificación en tiempo real'}
              </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              {!isOnline && (
                <Badge variant="destructive" className="flex items-center gap-1">
                  <WifiOff className="h-3 w-3" />
                  Offline
                </Badge>
              )}
              <Button asChild variant="outline" size="sm" className="gap-2">
                <a
                  href="https://tramites.ebajacalifornia.gob.mx/ventanillaunica/tramites/pesca/pesca-deportiva"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FileText className="h-4 w-4" />
                  Permiso de Pesca
                </a>
              </Button>
              <Select value={selectedTorneo} onValueChange={setSelectedTorneo}>
                <SelectTrigger className="w-[250px]">
                  <SelectValue placeholder="Seleccionar torneo" />
                </SelectTrigger>
                <SelectContent>
                  {torneos.map((torneo) => (
                    <SelectItem key={torneo.id} value={torneo.id}>
                      {torneo.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(() => {
                const currentTorneo = torneos.find(t => t.id === selectedTorneo);
                if (currentTorneo?.modalidad === 'JUNIOR') {
                  return (
                    <Select value={modalidadFilter} onValueChange={setModalidadFilter}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Modalidad" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todas las modalidades</SelectItem>
                        <SelectItem value="muro">🧱 Pesca desde muro</SelectItem>
                        <SelectItem value="lancha">🚤 Pesca desde lancha</SelectItem>
                      </SelectContent>
                    </Select>
                  );
                }
                return null;
              })()}
            </div>
          </div>

          {/* Offline Status */}
          {(!isOnline || pendingSync > 0) && (
            <div className="mb-6">
              <OfflineIndicator variant="full" />
            </div>
          )}

          {/* Cache Notice */}
          {usingCache && cacheTime && (
            <Card className="mb-4 border-warning">
              <CardContent className="py-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-warning-foreground">
                    <WifiOff className="h-4 w-4" />
                    <span>
                      Mostrando datos guardados del {formatCacheTime(cacheTime)}
                    </span>
                  </div>
                  {isOnline && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={fetchLeaderboard}
                      className="flex items-center gap-2"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Actualizar
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Disclaimer - Resultados no oficiales */}
          <Alert className="mb-4 border-warning bg-warning/10">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-amber-800">
              <strong>Resultados en vivo no oficiales.</strong> Los resultados serán oficiales una vez que se cierre la báscula y se validen todas las capturas.
            </AlertDescription>
          </Alert>

          {/* Banner de capturas pendientes de autorización del juez */}
          {pendientesCount > 0 && (
            <Alert className="mb-4 border-primary/40 bg-primary/5">
              <Clock className="h-4 w-4 text-primary" />
              <AlertDescription>
                ⏳ <strong>{pendientesCount}</strong> {pendientesCount === 1 ? "captura pendiente" : "capturas pendientes"} de autorización del juez. El leaderboard se actualizará cuando el juez las publique.
              </AlertDescription>
            </Alert>
          )}

          {/* Cuenta regresiva al cierre de báscula */}
          <CierreBasculaCountdown torneo={torneos.find(t => t.id === selectedTorneo)} />

          {/* Ganadores Primer Sábalo (solo SABALO) */}
          {currentTorneoObj?.modalidad === 'SABALO' && currentTorneoObj?.fecha_inicio && currentTorneoObj?.fecha_fin && (
            <PrimerSabaloPanel
              torneoId={selectedTorneo}
              fechaInicio={currentTorneoObj.fecha_inicio}
              fechaFin={currentTorneoObj.fecha_fin}
            />
          )}

          {/* Podium dinámico: aparece desde 1 equipo con puntos > 0 */}
          {(() => {
            if (loading) return null;
            const conPuntos = filteredEquipos.filter((e: any) => (e.puntos || 0) > 0);
            if (conPuntos.length === 0) return null;
            const top = conPuntos.slice(0, 3);
            // Orden visual: 2º, 1º, 3º (cuando hay 3); si hay menos, centrado
            const layout = top.length === 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[0], top[1]] : [top[0]];
            const cols = layout.length === 3 ? 'grid-cols-3' : layout.length === 2 ? 'grid-cols-2' : 'grid-cols-1';
            return (
              <div className={`grid ${cols} gap-4 mb-8 max-w-3xl mx-auto`}>
                {layout.map((eq: any) => {
                  const rank = top.indexOf(eq) + 1;
                  const isFirst = rank === 1;
                  const Icon = rank === 1 ? Trophy : rank === 2 ? Medal : Award;
                  const iconBg = rank === 1 ? 'bg-amber-400 animate-pulse' : rank === 2 ? 'bg-slate-400' : 'bg-amber-600';
                  return (
                    <div key={eq.id} className={`flex flex-col items-center group ${isFirst && layout.length === 3 ? '-mt-6' : ''}`}>
                      <div className="relative">
                        <TeamAvatar
                          logoUrl={eq.logo_url}
                          teamName={eq.nombre}
                          size={isFirst ? 'xl' : 'lg'}
                          showBorder
                          rank={rank}
                          className="group-hover:scale-110 transition-transform"
                        />
                        <div className={`absolute -bottom-2 -right-2 ${iconBg} rounded-full p-2 shadow-lg`}>
                          <Icon className={`${isFirst ? 'h-5 w-5' : 'h-4 w-4'} text-white`} />
                        </div>
                      </div>
                      <div className="mt-4 text-center">
                        <p className={`${isFirst ? 'font-bold text-base' : 'font-semibold text-sm'} truncate max-w-[140px]`}>
                          {eq.nombre}
                        </p>
                        <p className={`${isFirst ? 'text-sm' : 'text-xs'} text-muted-foreground`}>{eq.capitan}</p>
                        <p className={`${isFirst ? 'text-3xl' : 'text-2xl'} font-bold text-primary mt-1`}>{formatValor(eq.puntos, eq.tipo_valor)}{sufijoValor(eq)}</p>
                        {rank === 1 && <Badge className="bg-warning text-warning-foreground mt-1">🏆 1º Lugar</Badge>}
                        {rank === 2 && <Badge variant="secondary" className="mt-1">2º Lugar</Badge>}
                        {rank === 3 && <Badge variant="outline" className="mt-1">3º Lugar</Badge>}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* Bloque legacy del podio (oculto, reemplazado por el dinámico) */}
          {false && filteredEquipos.length >= 3 && (
            <div className="grid grid-cols-3 gap-4 mb-8">
              {/* 2nd Place */}
              <div 
                className="flex flex-col items-center group"
              >
                <div className="relative">
                  <TeamAvatar
                    logoUrl={filteredEquipos[1]?.logo_url}
                    teamName={filteredEquipos[1]?.nombre}
                    size="lg"
                    showBorder
                    rank={2}
                    className="group-hover:scale-110 transition-transform"
                  />
                  <div className="absolute -bottom-2 -right-2 bg-slate-400 rounded-full p-2 shadow-lg">
                    <Medal className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div className="mt-4 text-center">
                  <p className="font-semibold text-sm truncate max-w-[120px]">{filteredEquipos[1]?.nombre}</p>
                  <p className="text-xs text-muted-foreground">{filteredEquipos[1]?.capitan}</p>
                  <p className="text-2xl font-bold text-primary mt-1">{formatValor(filteredEquipos[1]?.puntos)}{esMarlinTorneo ? ' kg' : ''}</p>
                  <Badge variant="secondary" className="mt-1">2º Lugar</Badge>
                </div>
              </div>

              {/* 1st Place */}
              <div 
                className="flex flex-col items-center -mt-6 group"
              >
                <div className="relative">
                  <TeamAvatar
                    logoUrl={filteredEquipos[0]?.logo_url}
                    teamName={filteredEquipos[0]?.nombre}
                    size="xl"
                    showBorder
                    rank={1}
                    className="group-hover:scale-110 transition-transform"
                  />
                  <div className="absolute -bottom-2 -right-2 bg-amber-400 rounded-full p-2 shadow-lg animate-pulse">
                    <Trophy className="h-5 w-5 text-white" />
                  </div>
                </div>
                <div className="mt-4 text-center">
                  <p className="font-bold text-base truncate max-w-[140px]">{filteredEquipos[0]?.nombre}</p>
                  <p className="text-sm text-muted-foreground">{filteredEquipos[0]?.capitan}</p>
                  <p className="text-3xl font-bold text-primary mt-1">{formatValor(filteredEquipos[0]?.puntos)}{esMarlinTorneo ? ' kg' : ''}</p>
                  <Badge className="bg-warning text-warning-foreground mt-1">🏆 1º Lugar</Badge>
                </div>
              </div>

              {/* 3rd Place */}
              <div 
                className="flex flex-col items-center group"
              >
                <div className="relative">
                  <TeamAvatar
                    logoUrl={filteredEquipos[2]?.logo_url}
                    teamName={filteredEquipos[2]?.nombre}
                    size="lg"
                    showBorder
                    rank={3}
                    className="group-hover:scale-110 transition-transform"
                  />
                  <div className="absolute -bottom-2 -right-2 bg-amber-600 rounded-full p-2 shadow-lg">
                    <Award className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div className="mt-4 text-center">
                  <p className="font-semibold text-sm truncate max-w-[120px]">{filteredEquipos[2]?.nombre}</p>
                  <p className="text-xs text-muted-foreground">{filteredEquipos[2]?.capitan}</p>
                  <p className="text-2xl font-bold text-primary mt-1">{formatValor(filteredEquipos[2]?.puntos)}{esMarlinTorneo ? ' kg' : ''}</p>
                  <Badge variant="outline" className="mt-1">3º Lugar</Badge>
                </div>
              </div>
            </div>
          )}

          {/* Rest of Teams as Cards */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Fish className="h-5 w-5" />
                Clasificación General
              </CardTitle>
              <CardDescription>
                {esMarlinTorneo
                  ? 'Primero los marlines azules pesados en báscula (kg); después los equipos por puntos de liberación'
                  : 'Puntos totales por equipo'}


              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">Cargando resultados...</p>
                </div>
              ) : filteredEquipos.length > 0 ? (
                <div className="space-y-3">
                  {filteredEquipos.map((equipo: any, index: number) => {
                    const sinPuntos = (equipo.puntos || 0) === 0;
                    const podio = !sinPuntos && index < 3;
                    return (
                      <div
                        key={equipo.id}
                        className={`flex items-center gap-2 sm:gap-4 p-3 sm:p-4 rounded-lg transition-all ${
                          podio ? "bg-muted/50 border border-primary/20" : "bg-card border"
                        } ${sinPuntos ? "opacity-70" : ""}`}
                      >
                        {/* Rank */}
                        <div className="shrink-0 flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-muted font-bold text-base sm:text-lg">
                          {!sinPuntos && (getRankIcon(index) || index + 1)}
                          {sinPuntos && <span className="text-muted-foreground">{index + 1}</span>}
                        </div>

                        {/* Team Avatar */}
                        <div className="shrink-0">
                          <TeamAvatar
                            logoUrl={equipo.logo_url}
                            teamName={equipo.nombre}
                            size="md"
                            rank={podio ? index + 1 : undefined}
                          />
                        </div>

                        {/* Team Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <p className={`font-semibold truncate ${sinPuntos ? "text-muted-foreground" : ""}`}>
                              {equipo.nombre}
                            </p>
                            {!sinPuntos && <span className="shrink-0">{getRankBadge(index)}</span>}
                          </div>
                          <p className="text-sm text-muted-foreground truncate">{equipo.capitan}</p>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            {esMarlinTorneo && !sinPuntos && equipo.primera_hora && (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground whitespace-nowrap">
                                {equipo.tipo_valor === 'pts' ? 'Primera liberación' : 'Pesado'} {new Date(equipo.primera_hora).toLocaleString('es-MX', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                              </Badge>
                            )}
                            {esMarlinTorneo && !sinPuntos && equipo.tipo_valor === 'pts' && (
                              <Badge variant="secondary" className="text-[10px] whitespace-nowrap">
                                {equipo.capturas} liberación{equipo.capturas === 1 ? '' : 'es'}
                              </Badge>
                            )}
                            {sinPuntos && (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground whitespace-nowrap">
                                Sin capturas aún
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* Stats */}
                        <div className="text-right shrink-0">
                          <p className={`text-xl sm:text-2xl font-bold whitespace-nowrap ${sinPuntos ? "text-muted-foreground" : "text-primary"}`}>
                            {formatValor(equipo.puntos, equipo.tipo_valor)}
                          </p>
                          <p className="text-xs text-muted-foreground">{esMarlinTorneo ? (equipo.tipo_valor === 'pts' ? 'puntos' : 'kg') : "puntos"}</p>
                        </div>


                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Trophy className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-xl font-semibold mb-2">Sin resultados</h3>
                  <p className="text-muted-foreground">
                    {usingCache 
                      ? 'No hay datos guardados para este torneo' 
                      : 'Las capturas validadas aparecerán aquí'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Real-time indicator */}
          <div className="flex justify-center mt-6">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {isOnline && !usingCache ? (
                <>
                  <div className="w-2 h-2 bg-success rounded-full animate-pulse"></div>
                  Actualización en tiempo real activa
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4" />
                  {usingCache ? 'Mostrando datos guardados' : 'Sin conexión'}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Dialog de capturas del equipo */}
      <EquipoCapturasDialog 
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        equipo={selectedEquipo}
        capturas={equipoCapturas}
        userRoles={userRoles}
        modalidad={currentTorneoObj?.modalidad}
      />
    </Layout>
  );
};

export default Leaderboard;
