import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DollarSign, Users, Trophy, Wifi, WifiOff, RefreshCw, Medal, Fish, AlertTriangle, Plus } from "lucide-react";
import { TeamAvatar } from "@/components/leaderboard/TeamAvatar";
import { Button } from "@/components/ui/button";
import { MejorarPollasModal } from "@/components/equipo/MejorarPollasModal";
import { fetchTorneoVigente } from "@/lib/testMode";
import { isEspecieVarias, isMarlinAzul } from "@/lib/marlinRanking";

// ===== Tipos =====

interface TeamRanking {
  rowId?: string;
  equipoId: string;
  nombre: string;
  capitan: string;
  logo_url: string | null;
  puntos: number;
  capturas: number;
}

interface EquipoInscrito {
  equipoId: string;
  nombre: string;
  capitan: string;
  logo_url: string | null;
}

interface PollaLeaderboard {
  id: string;
  nombre: string;
  descripcion: string | null;
  monto: number;
  totalAcumulado: number;
  bolsaRepartir: number;
  equiposCount: number;
  rankings: TeamRanking[];
  inscritos: EquipoInscrito[];
}

interface PescadorRanking {
  participanteId: string;
  nombre: string;
  equipoNombre: string;
  puntos: number;
  capturas: number;
}

type SabaloDayState = "ACTIVO" | "DESIERTO_TRASLADADO" | "DESIERTO_FINAL";

interface SabaloDay {
  rankings: PescadorRanking[];
  bolsaCents: number;
  state: SabaloDayState;
  label: string;
}

interface PescadorInscrito {
  participanteId: string;
  nombre: string;
  equipoNombre: string;
}

interface SabaloPollaLeaderboard {
  id: string;
  nombre: string;
  descripcion: string | null;
  monto: number;
  totalAcumulado: number;
  bolsaRepartir: number;
  inscritosCount: number;
  dia1: SabaloDay;
  dia2: SabaloDay;
  general: PescadorRanking[];
  desierta: boolean;
  reintegroPorInscrito: number;
  inscritos: PescadorInscrito[];
}

// ===== Filtros de especies para Marlín 2026 =====

const getSpeciesFilter = (pollaNombre: string): (especie: string) => boolean => {
  const nombreLower = pollaNombre.toLowerCase();
  // Pollas Marlín Azul (Mini / Media / Master / Mamastrosa) o legacy "Billfish"
  if (
    nombreLower.includes("mamastrosa") ||
    nombreLower.includes("master") ||
    nombreLower.includes("media") ||
    nombreLower.includes("mini") ||
    nombreLower.includes("billfish") ||
    nombreLower.includes("marlín azul") ||
    nombreLower.includes("marlin azul")
  ) {
    return isMarlinAzul;
  }
  // Especies Varias (Atún, Dorado, Wahoo)
  if (nombreLower.includes("especies") || nombreLower.includes("varias")) {
    return isEspecieVarias;
  }
  return () => true;
};

// True para pollas cuyo ranking se decide por MAYOR PESO (kg), no por puntos.
const isPesoPolla = (nombre: string): boolean => {
  const n = nombre.toLowerCase();
  return (
    n.includes("mamastrosa") ||
    n.includes("master") ||
    n.includes("media") ||
    n.includes("mini") ||
    n.includes("billfish") ||
    n.includes("especies") ||
    n.includes("varias")
  );
};

// ===== Componente =====

const Pollas = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pollasLeaderboards, setPollasLeaderboards] = useState<PollaLeaderboard[]>([]);
  const [sabaloPollas, setSabaloPollas] = useState<SabaloPollaLeaderboard[]>([]);
  const [isRealtime, setIsRealtime] = useState(true);
  const [torneoActivo, setTorneoActivo] = useState<{
    id: string;
    nombre: string;
    modalidad: string;
    fecha_inicio: string | null;
    fecha_fin: string | null;
    finalizado: boolean;
    cierre_inscripciones: string | null;
  } | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [userInscripcion, setUserInscripcion] = useState<{ inscripcionId: string; equipoId: string; pollasIds: string[] } | null>(null);
  const [upgradeModal, setUpgradeModal] = useState<{ open: boolean; pollaId?: string }>({ open: false });
  const [inscripcionesCerradas, setInscripcionesCerradas] = useState(false);

  const fmtMoney = (cents: number) =>
    `$${(cents / 100).toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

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
      (_event, session) => {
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
        .select("equipo_id, equipos(inscripciones(id, estado_pago, torneo_id, inscripcion_pollas(polla_id)))")
        .eq("user_id", userId),
      supabase.from("user_roles").select("role").eq("user_id", userId),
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
      await fetchTorneoActivo(inscriptionsResult.data || []);
    }
  };

  const fetchTorneoActivo = async (participantesData: any[] = []) => {
    const torneo = await fetchTorneoVigente(
      "id, nombre, modalidad, fecha_inicio, fecha_fin, finalizado, cierre_inscripciones"
    );

    if (torneo) {
      const t = torneo as any;
      setTorneoActivo(t);
      const cerrado = t.cierre_inscripciones && new Date(t.cierre_inscripciones) <= new Date();
      setInscripcionesCerradas(!!cerrado);

      // Resolver inscripción pagada del usuario para este torneo
      for (const p of participantesData) {
        const equipos = p.equipos as any;
        const insc = equipos?.inscripciones?.find(
          (i: any) => i.estado_pago === "PAGADO" && i.torneo_id === t.id
        );
        if (insc) {
          setUserInscripcion({
            inscripcionId: insc.id,
            equipoId: p.equipo_id,
            pollasIds: (insc.inscripcion_pollas || []).map((ip: any) => ip.polla_id),
          });
          break;
        }
      }

      fetchPollasLeaderboards(t);
    }
  };


  const fetchPollasLeaderboards = async (torneo: NonNullable<typeof torneoActivo>) => {
    // Purgar caché viejo del service worker para datos de pollas (one-time, seguro de ejecutar siempre)
    if (typeof caches !== "undefined") {
      try {
        const cache = await caches.open("supabase-api");
        const keys = await cache.keys();
        await Promise.all(
          keys
            .filter((req) => req.url.includes("/rest/v1/rpc/get_pollas_"))
            .map((req) => cache.delete(req))
        );
      } catch {
        // ignore
      }
    }

    const { data: pollas } = await supabase
      .from("pollas")
      .select("id, nombre, descripcion, monto")
      .eq("activa", true)
      .eq("modalidad", torneo.modalidad)
      .order("monto", { ascending: false });

    if (!pollas) return;

    const { data: inscritosFlat } = await supabase.rpc("get_pollas_inscritos", {
      p_torneo_id: torneo.id,
    });

    const inscripcionPollas = (inscritosFlat || []).map((row: any) => ({
      polla_id: row.polla_id,
      aporte: row.aporte,
      inscripcion: {
        torneo_id: torneo.id,
        estado_pago: "PAGADO",
        equipo_id: row.equipo_id,
        equipo: {
          id: row.equipo_id,
          nombre: row.equipo_nombre,
          capitan: row.equipo_capitan,
          logo_url: row.equipo_logo_url,
        },
      },
    }));


    if (torneo.modalidad === "SABALO") {
      setPollasLeaderboards([]);
      await buildSabaloLeaderboards(torneo, pollas, inscripcionPollas || []);
    } else {
      setSabaloPollas([]);
      buildMarlinLeaderboards(torneo, pollas, inscripcionPollas || []);
    }
    setLastUpdated(new Date());
  };

  // ===== Marlín 2026: ranking por MAYOR PESO (peso_kg) para pollas de peso;
  // el resto (C&R si existiera) sigue por suma de puntos.
  const buildMarlinLeaderboards = async (
    torneo: NonNullable<typeof torneoActivo>,
    pollas: any[],
    inscripcionPollas: any[]
  ) => {
    const { data: capturas } = await supabase
      .from("capturas")
      .select("equipo_id, especie, tipo, puntos, peso_kg, peso_lb, hora_captura, updated_at, estado")
      .eq("torneo_id", torneo.id)
      .eq("estado", "PUBLICADO");

    const leaderboards: PollaLeaderboard[] = pollas.map(polla => {
      const inscripcionesPolla = inscripcionPollas.filter(ip =>
        ip.polla_id === polla.id &&
        ip.inscripcion?.torneo_id === torneo.id &&
        ip.inscripcion?.estado_pago === "PAGADO"
      );

      const totalAcumulado = inscripcionesPolla.reduce((sum, ip) => sum + ip.aporte, 0);
      const bolsaRepartir = Math.floor(totalAcumulado * 0.9);
      const speciesFilter = getSpeciesFilter(polla.nombre);
      const pesoRanking = isPesoPolla(polla.nombre);
      const equiposMap = new Map<string, TeamRanking & { primeraHora?: string | null }>();
      const inscritosMap = new Map<string, EquipoInscrito>();
      // Pollas por peso: una fila por ejemplar pesado (igual que el leaderboard general)
      const filasPeso: (TeamRanking & { primeraHora?: string | null })[] = [];

      inscripcionesPolla.forEach(ip => {
        const equipo = ip.inscripcion?.equipo;
        if (!equipo) return;
        if (!inscritosMap.has(equipo.id)) {
          inscritosMap.set(equipo.id, {
            equipoId: equipo.id,
            nombre: equipo.nombre || "Equipo",
            capitan: equipo.capitan || "Sin capitán",
            logo_url: equipo.logo_url || null,
          });
        }
        if (pesoRanking) {
          if (filasPeso.some(f => f.equipoId === equipo.id)) return;
        } else if (equiposMap.has(equipo.id)) {
          return;
        }
        const capturasEquipo = (capturas || []).filter(c =>
          c.equipo_id === equipo.id &&
          speciesFilter(c.especie) &&
          // Pollas por peso: solo ejemplares pesados en báscula.
          // Pollas por puntos (C&R): solo liberaciones.
          (pesoRanking ? c.tipo === "PESAJE" : c.tipo === "LIBERACION")
        );

        if (pesoRanking) {
          // Cada ejemplar pesado es su propia fila
          capturasEquipo.forEach((c, i) => {
            const kg = c.peso_kg != null
              ? Number(c.peso_kg)
              : c.peso_lb != null
                ? Number(c.peso_lb) / 2.20462
                : 0;
            if (kg <= 0) return;
            filasPeso.push({
              rowId: `${equipo.id}-${c.hora_captura || c.updated_at || i}-${kg}`,
              equipoId: equipo.id,
              nombre: equipo.nombre || "Equipo",
              capitan: equipo.capitan || "Sin capitán",
              logo_url: equipo.logo_url || null,
              puntos: Math.floor(kg * 10) / 10,
              capturas: 1,
              primeraHora: c.hora_captura || c.updated_at || null,
            });
          });
          return;
        }

        // Desempate por puntos: gana quien registró antes su PRIMERA liberación
        const primeraHoraEquipo = capturasEquipo.reduce<string | null>((min, c) => {
          const h = c.hora_captura || c.updated_at || null;
          if (!h) return min;
          return !min || h.localeCompare(min) < 0 ? h : min;
        }, null);

        equiposMap.set(equipo.id, {
          equipoId: equipo.id,
          nombre: equipo.nombre || "Equipo",
          capitan: equipo.capitan || "Sin capitán",
          logo_url: equipo.logo_url || null,
          puntos: capturasEquipo.reduce((s, c) => s + (c.puntos || 0), 0),
          capturas: capturasEquipo.length,
          primeraHora: primeraHoraEquipo,
        });
      });

      const rankings = (pesoRanking ? filasPeso : Array.from(equiposMap.values())).sort((a, b) => {
        if (b.puntos !== a.puntos) return b.puntos - a.puntos;
        // Desempate: quien presentó primero el ejemplar (menor hora gana)
        if (!a.primeraHora && !b.primeraHora) return 0;
        if (!a.primeraHora) return 1;
        if (!b.primeraHora) return -1;
        return a.primeraHora.localeCompare(b.primeraHora);
      });
      const inscritos = Array.from(inscritosMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));

      return {
        id: polla.id,
        nombre: polla.nombre,
        descripcion: polla.descripcion,
        monto: polla.monto,
        totalAcumulado,
        bolsaRepartir,
        equiposCount: inscritos.length,
        rankings,
        inscritos,
      };
    });

    setPollasLeaderboards(leaderboards);
  };

  // ===== Sábalo (por pescador, día 1 / día 2) =====
  const buildSabaloLeaderboards = async (
    torneo: NonNullable<typeof torneoActivo>,
    pollas: any[],
    inscripcionPollas: any[]
  ) => {
    // Capturas con participante_id y hora
    const { data: capturas } = await supabase
      .from("capturas")
      .select("id, equipo_id, participante_id, especie, puntos, estado, hora_captura, updated_at")
      .eq("torneo_id", torneo.id)
      .eq("estado", "PUBLICADO");

    // Cargar TODOS los participantes de los equipos inscritos en la polla
    const equipoIds = Array.from(new Set(
      inscripcionPollas
        .map(ip => ip.inscripcion?.equipo_id)
        .filter(Boolean)
    ));

    const { data: participantes } = equipoIds.length
      ? await supabase.rpc("get_pollas_participantes", { p_torneo_id: torneo.id })
      : { data: [] as any[] };


    const participantesById = new Map<string, { nombre: string; equipo_id: string }>();
    (participantes || []).forEach(p => participantesById.set(p.id, { nombre: p.nombre, equipo_id: p.equipo_id }));

    const equipoNameById = new Map<string, string>();
    inscripcionPollas.forEach(ip => {
      const eq = ip.inscripcion?.equipo;
      if (eq?.id) equipoNameById.set(eq.id, eq.nombre || "");
    });

    const todayStr = new Date().toISOString().slice(0, 10);
    const dia1Closed = !!torneo.fecha_inicio && todayStr > torneo.fecha_inicio;
    const dia2Closed = !!torneo.fecha_fin && todayStr > torneo.fecha_fin;

    const leaderboards: SabaloPollaLeaderboard[] = pollas.map(polla => {
      const inscripcionesPolla = inscripcionPollas.filter(ip =>
        ip.polla_id === polla.id &&
        ip.inscripcion?.torneo_id === torneo.id &&
        ip.inscripcion?.estado_pago === "PAGADO"
      );
      const totalAcumulado = inscripcionesPolla.reduce((sum, ip) => sum + ip.aporte, 0);
      const bolsaRepartir = Math.floor(totalAcumulado * 0.9);
      const inscritosCount = inscripcionesPolla.length;

      // Set de equipos elegibles (los inscritos a esta polla)
      const equiposElegibles = new Set<string>(
        inscripcionesPolla.map(ip => ip.inscripcion?.equipo_id).filter(Boolean)
      );

      // Lista de pescadores inscritos (todos los participantes de los equipos inscritos)
      const inscritos: PescadorInscrito[] = (participantes || [])
        .filter(p => equiposElegibles.has(p.equipo_id))
        .map(p => ({
          participanteId: p.id,
          nombre: p.nombre,
          equipoNombre: equipoNameById.get(p.equipo_id) || "",
        }))
        .sort((a, b) =>
          a.equipoNombre.localeCompare(b.equipoNombre) || a.nombre.localeCompare(b.nombre)
        );

      // Helper: arma ranking por participante a partir de capturas filtradas por fecha
      const buildRanking = (filterFn: (capDate: string | null) => boolean): PescadorRanking[] => {
        const map = new Map<string, PescadorRanking>();
        (capturas || []).forEach(c => {
          if (!equiposElegibles.has(c.equipo_id)) return;
          const capDate = (c.hora_captura || c.updated_at)?.slice(0, 10) || null;
          if (!filterFn(capDate)) return;
          const partId = c.participante_id;
          if (!partId) return;
          const meta = participantesById.get(partId);
          if (!meta) return;
          const prev = map.get(partId) || {
            participanteId: partId,
            nombre: meta.nombre,
            equipoNombre: equipoNameById.get(meta.equipo_id) || "",
            puntos: 0,
            capturas: 0,
          };
          prev.puntos += c.puntos || 0;
          prev.capturas += 1;
          map.set(partId, prev);
        });
        return Array.from(map.values()).sort((a, b) => b.puntos - a.puntos);
      };

      const dia1Rankings = torneo.fecha_inicio
        ? buildRanking(d => d === torneo.fecha_inicio)
        : [];
      const dia2Rankings = torneo.fecha_fin
        ? buildRanking(d => d === torneo.fecha_fin)
        : [];
      const generalRankings = buildRanking(() => true);

      const dia1Tieneganador = dia1Rankings.some(r => r.puntos > 0);
      const dia2Tieneganador = dia2Rankings.some(r => r.puntos > 0);

      // Bolsas calculadas sobre la bolsa a repartir (90%), no sobre el total
      let dia1Bolsa = Math.floor(bolsaRepartir * 0.5);
      let dia2Bolsa = bolsaRepartir - dia1Bolsa;
      let dia1State: SabaloDayState = "ACTIVO";
      let dia2State: SabaloDayState = "ACTIVO";

      // Si día 1 cerró sin ganador → su bolsa pasa al día 2
      if (dia1Closed && !dia1Tieneganador) {
        dia1State = "DESIERTO_TRASLADADO";
        dia2Bolsa = bolsaRepartir;
        dia1Bolsa = 0;
      }

      // Si torneo finalizado y día 2 también desierto → polla desierta
      const desierta = torneo.finalizado && !dia1Tieneganador && !dia2Tieneganador;
      if (desierta) {
        dia1State = "DESIERTO_FINAL";
        dia2State = "DESIERTO_FINAL";
      } else if (dia2Closed && !dia2Tieneganador) {
        dia2State = "DESIERTO_FINAL";
      }

      const reintegroPorInscrito = desierta && inscritosCount > 0
        ? Math.floor(bolsaRepartir / inscritosCount)
        : 0;

      return {
        id: polla.id,
        nombre: polla.nombre,
        descripcion: polla.descripcion,
        monto: polla.monto,
        totalAcumulado,
        bolsaRepartir,
        inscritosCount,
        dia1: {
          rankings: dia1Rankings,
          bolsaCents: dia1Bolsa,
          state: dia1State,
          label: torneo.fecha_inicio || "Día 1",
        },
        dia2: {
          rankings: dia2Rankings,
          bolsaCents: dia2Bolsa,
          state: dia2State,
          label: torneo.fecha_fin || "Día 2",
        },
        general: generalRankings,
        desierta,
        reintegroPorInscrito,
        inscritos,
      };
    });

    setSabaloPollas(leaderboards);
  };

  // Realtime + fallback polling
  useEffect(() => {
    if (!torneoActivo?.id) return;

    let pollIntervalId: number | null = null;
    const startPolling = () => {
      if (pollIntervalId) return;
      pollIntervalId = window.setInterval(() => {
        fetchPollasLeaderboards(torneoActivo);
      }, 15000);
    };
    const stopPolling = () => {
      if (pollIntervalId) {
        clearInterval(pollIntervalId);
        pollIntervalId = null;
      }
    };

    const refreshNow = () => fetchPollasLeaderboards(torneoActivo);
    const handleVisibility = () => { if (!document.hidden) refreshNow(); };

    refreshNow();
    window.addEventListener("focus", refreshNow);
    document.addEventListener("visibilitychange", handleVisibility);

    const channel = supabase
      .channel("pollas-leaderboard")
      .on("postgres_changes", { event: "*", schema: "public", table: "inscripcion_pollas" }, refreshNow)
      .on("postgres_changes", { event: "*", schema: "public", table: "inscripciones" }, refreshNow)
      .on("postgres_changes", { event: "*", schema: "public", table: "capturas" }, refreshNow)
      .subscribe((status) => {
        const subscribed = status === "SUBSCRIBED";
        setIsRealtime(subscribed);
        if (subscribed) stopPolling(); else startPolling();
      });

    return () => {
      stopPolling();
      window.removeEventListener("focus", refreshNow);
      document.removeEventListener("visibilitychange", handleVisibility);
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [torneoActivo?.id]);

  const isSabalo = torneoActivo?.modalidad === "SABALO";
  const totalGeneral = isSabalo
    ? sabaloPollas.reduce((s, p) => s + p.totalAcumulado, 0)
    : pollasLeaderboards.reduce((s, p) => s + p.totalAcumulado, 0);
  const totalRepartir = Math.floor(totalGeneral * 0.9);
  const pollasCount = isSabalo ? sabaloPollas.length : pollasLeaderboards.length;
  const participantesUnicos = isSabalo
    ? new Set(sabaloPollas.flatMap((p) => p.inscritos.map((i: any) => i.participanteId))).size
    : new Set(pollasLeaderboards.flatMap((p) => p.inscritos.map((i: any) => i.equipoId))).size;


  const getMedalColor = (rank: number) => {
    switch (rank) {
      case 1: return "text-amber-500";
      case 2: return "text-slate-400";
      case 3: return "text-amber-700";
      default: return "text-muted-foreground";
    }
  };

  const getRankBadge = (rank: number) =>
    rank <= 3
      ? <Medal className={`h-5 w-5 ${getMedalColor(rank)}`} />
      : <span className="text-sm font-bold text-muted-foreground w-5 text-center">{rank}</span>;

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
            <h1 className="text-3xl font-bold">Premiación de Pollas</h1>
            {torneoActivo && (
              <p className="text-muted-foreground">
                {torneoActivo.nombre}
                {isSabalo && " · Bolsa a repartir = 90% del total (10% comisión de manejo) · 50% día 1 / 50% día 2"}
                {!isSabalo && " · Bolsa a repartir = 90% del total (10% comisión de manejo)"}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={isRealtime ? "default" : "secondary"}
              className="w-fit flex items-center gap-1"
              title={lastUpdated ? `Última actualización: ${lastUpdated.toLocaleTimeString()}` : undefined}
            >
              {isRealtime ? <><Wifi className="h-3 w-3 animate-pulse" />Tiempo Real</> : <><WifiOff className="h-3 w-3" />Actualización manual</>}
            </Badge>
            <button
              type="button"
              onClick={() => torneoActivo && fetchPollasLeaderboards(torneoActivo)}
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
              <CardTitle className="text-sm font-medium">Bolsa total / a repartir</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{fmtMoney(totalRepartir)}</div>
              <p className="text-xs text-muted-foreground">
                Total {fmtMoney(totalGeneral)} · 10% comisión de manejo
              </p>
            </CardContent>
          </Card>

          <Card className="hover-scale">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pollas Activas</CardTitle>
              <Trophy className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{pollasCount}</div>
              <p className="text-xs text-muted-foreground">Categorías con rankings</p>
            </CardContent>
          </Card>

          <Card className="hover-scale">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {isSabalo ? "Pescadores Inscritos" : "Equipos Inscritos"}
              </CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{participantesUnicos}</div>
              <p className="text-xs text-muted-foreground">
                Pagaron polla (todos los inscritos)
              </p>
            </CardContent>
          </Card>
        </div>

        {/* SABALO */}
        {isSabalo && (
          <div className="grid gap-6 md:grid-cols-2">
            {sabaloPollas.map((polla, index) => (
              <Card key={polla.id} className="flex flex-col animate-fade-in hover-scale" style={{ animationDelay: `${index * 100}ms` }}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{polla.nombre}</CardTitle>
                    <Badge variant="outline">{fmtMoney(polla.monto)} / pescador</Badge>
                  </div>
                  {polla.descripcion && <CardDescription>{polla.descripcion}</CardDescription>}
                </CardHeader>
                <CardContent className="flex-1 space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="text-center p-2 bg-muted/50 rounded-lg">
                      <div className="text-base font-bold">{fmtMoney(polla.totalAcumulado)}</div>
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Bolsa total</div>
                    </div>
                    <div className="text-center p-2 bg-primary/10 rounded-lg border border-primary/30">
                      <div className="text-base font-bold text-primary">{fmtMoney(polla.bolsaRepartir)}</div>
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">A repartir (90%)</div>
                    </div>
                    <div className="text-center p-2 bg-muted/50 rounded-lg">
                      <div className="text-base font-bold">{polla.inscritosCount}</div>
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Inscritos</div>
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground text-center -mt-2">
                    Se descuenta el 10% por comisión de manejo (reglamento).
                  </p>

                  {userInscripcion && !userInscripcion.pollasIds.includes(polla.id) && !inscripcionesCerradas && !polla.desierta && (
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => setUpgradeModal({ open: true, pollaId: polla.id })}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Inscribirme a esta polla
                    </Button>
                  )}



                  {polla.desierta ? (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm space-y-1">
                      <div className="flex items-center gap-2 font-medium text-destructive">
                        <AlertTriangle className="h-4 w-4" />
                        Polla declarada desierta
                      </div>
                      <p className="text-muted-foreground">
                        Se reintegra el 90% a cada inscrito: <strong>{fmtMoney(polla.reintegroPorInscrito)}</strong>.
                      </p>
                    </div>
                  ) : (
                    <Tabs defaultValue="dia1">
                      <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="dia1">Día 1</TabsTrigger>
                        <TabsTrigger value="dia2">Día 2</TabsTrigger>
                        <TabsTrigger value="general">General</TabsTrigger>
                      </TabsList>

                      <TabsContent value="dia1">
                        <DayPanel day={polla.dia1} fmtMoney={fmtMoney} getRankBadge={getRankBadge} />
                      </TabsContent>
                      <TabsContent value="dia2">
                        <DayPanel day={polla.dia2} fmtMoney={fmtMoney} getRankBadge={getRankBadge} />
                      </TabsContent>
                      <TabsContent value="general">
                        <GeneralPanel rankings={polla.general} getRankBadge={getRankBadge} />
                      </TabsContent>
                    </Tabs>
                  )}

                  <details className="group rounded-lg border border-border/60 bg-muted/20">
                    <summary className="cursor-pointer list-none p-3 flex items-center justify-between text-sm font-medium">
                      <span className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        Pescadores inscritos ({polla.inscritos.length})
                      </span>
                      <span className="text-xs text-muted-foreground group-open:hidden">Mostrar</span>
                      <span className="text-xs text-muted-foreground hidden group-open:inline">Ocultar</span>
                    </summary>
                    <div className="max-h-64 overflow-y-auto px-3 pb-3 space-y-1">
                      {polla.inscritos.length === 0 ? (
                        <div className="text-center py-2 text-xs text-muted-foreground">Sin inscritos</div>
                      ) : (
                        polla.inscritos.map(p => (
                          <div key={p.participanteId} className="flex items-center justify-between text-xs py-1 border-b border-border/30 last:border-0">
                            <span className="truncate font-medium">{p.nombre}</span>
                            <span className="text-muted-foreground truncate ml-2">{p.equipoNombre}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </details>
                </CardContent>
              </Card>
            ))}

            {sabaloPollas.length === 0 && (
              <Card className="py-12 text-center animate-fade-in md:col-span-2">
                <Trophy className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">No hay pollas activas</h3>
                <p className="text-muted-foreground">
                  Las pollas aparecerán aquí cuando estén disponibles.
                </p>
              </Card>
            )}
          </div>
        )}

        {/* MARLIN / OTRAS (UI previa por equipos) */}
        {!isSabalo && (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {pollasLeaderboards.map((polla, index) => (
              <Card key={polla.id} className="flex flex-col animate-fade-in hover-scale" style={{ animationDelay: `${index * 100}ms` }}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{polla.nombre}</CardTitle>
                    <Badge variant="outline">{fmtMoney(polla.monto)}</Badge>
                  </div>
                  {polla.descripcion && <CardDescription>{polla.descripcion}</CardDescription>}
                </CardHeader>
                <CardContent className="flex-1 space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="text-center p-2 bg-muted/50 rounded-lg">
                      <div className="text-base font-bold">{fmtMoney(polla.totalAcumulado)}</div>
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Bolsa total</div>
                    </div>
                    <div className="text-center p-2 bg-primary/10 rounded-lg border border-primary/30">
                      <div className="text-base font-bold text-primary">{fmtMoney(polla.bolsaRepartir)}</div>
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">A repartir (90%)</div>
                    </div>
                    <div className="text-center p-2 bg-muted/50 rounded-lg">
                      <div className="text-base font-bold">{polla.equiposCount}</div>
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Equipos</div>
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground text-center -mt-2">
                    Se descuenta el 10% por comisión de manejo (reglamento).
                  </p>

                  {userInscripcion && !userInscripcion.pollasIds.includes(polla.id) && !inscripcionesCerradas && (
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => setUpgradeModal({ open: true, pollaId: polla.id })}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Inscribirme a esta polla
                    </Button>
                  )}



                  <div className="space-y-2">
                    <h4 className="text-sm font-medium flex items-center gap-1">
                      <Trophy className="h-4 w-4" />
                      Ranking
                    </h4>
                    {polla.rankings.length > 0 && polla.rankings.some(r => r.capturas > 0) ? (
                      <div className="max-h-80 overflow-y-auto space-y-2">
                        {polla.rankings.filter(r => r.capturas > 0).map((team, idx) => (
                          <div
                            key={team.rowId || team.equipoId}
                            className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${
                              idx < 3
                                ? "bg-gradient-to-r from-muted/80 to-muted/30 border border-muted-foreground/10"
                                : "bg-muted/30 hover:bg-muted/50"
                            }`}
                          >
                            <div className="flex-shrink-0">{getRankBadge(idx + 1)}</div>
                            <TeamAvatar
                              logoUrl={team.logo_url}
                              teamName={team.nombre}
                              size="sm"
                              showBorder={idx < 3}
                              rank={idx + 1}
                            />
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">{team.nombre}</p>
                              <p className="text-xs text-muted-foreground truncate">{team.capitan}</p>
                            </div>
                            <div className="text-right flex-shrink-0">
                              <p className="font-bold text-primary">
                                {isPesoPolla(polla.nombre)
                                  ? `${Number(team.puntos).toFixed(1)} kg`
                                  : `${team.puntos} pts`}
                              </p>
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
                        Sin capturas registradas aún
                      </div>
                    )}
                  </div>

                  <details className="group rounded-lg border border-border/60 bg-muted/20">
                    <summary className="cursor-pointer list-none p-3 flex items-center justify-between text-sm font-medium">
                      <span className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        Equipos inscritos ({polla.inscritos.length})
                      </span>
                      <span className="text-xs text-muted-foreground group-open:hidden">Mostrar</span>
                      <span className="text-xs text-muted-foreground hidden group-open:inline">Ocultar</span>
                    </summary>
                    <div className="max-h-64 overflow-y-auto px-3 pb-3 space-y-1">
                      {polla.inscritos.length === 0 ? (
                        <div className="text-center py-2 text-xs text-muted-foreground">Sin inscritos</div>
                      ) : (
                        polla.inscritos.map(eq => {
                          const rank = polla.rankings.find(r => r.equipoId === eq.equipoId);
                          const sinCapturas = !rank || rank.capturas === 0;
                          return (
                            <div key={eq.equipoId} className="flex items-center gap-2 text-xs py-1 border-b border-border/30 last:border-0">
                              <TeamAvatar logoUrl={eq.logo_url} teamName={eq.nombre} size="sm" />
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">{eq.nombre}</p>
                                <p className="text-muted-foreground truncate">{eq.capitan}</p>
                              </div>
                              {sinCapturas && (
                                <Badge variant="secondary" className="text-[10px]">Sin capturas</Badge>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </details>
                </CardContent>
              </Card>
            ))}

            {pollasLeaderboards.length === 0 && (
              <Card className="py-12 text-center animate-fade-in md:col-span-2 lg:col-span-3">
                <Trophy className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">No hay pollas activas</h3>
                <p className="text-muted-foreground">
                  Las pollas aparecerán aquí cuando estén disponibles.
                </p>
              </Card>
            )}
          </div>
        )}
      </div>

      {userInscripcion && (
        <MejorarPollasModal
          open={upgradeModal.open}
          onOpenChange={(o) => setUpgradeModal({ open: o, pollaId: o ? upgradeModal.pollaId : undefined })}
          inscripcionId={userInscripcion.inscripcionId}
          pollasActuales={userInscripcion.pollasIds.map(id => ({ id, polla_id: id, aporte: 0, estado: "activa" }))}
          pollaPreseleccionadaId={upgradeModal.pollaId}
          onSuccess={() => {
            if (user) checkAccess(user.id);
          }}
        />
      )}
    </Layout>
  );
};

// ===== Subcomponentes Sábalo =====

function DayPanel({
  day,
  fmtMoney,
  getRankBadge,
}: {
  day: SabaloDay;
  fmtMoney: (c: number) => string;
  getRankBadge: (r: number) => JSX.Element;
}) {
  return (
    <div className="space-y-3 pt-2">
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground">{day.label}</div>
        <div className="text-right">
          <div className="text-lg font-bold text-primary">{fmtMoney(day.bolsaCents)}</div>
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Bolsa</div>
        </div>
      </div>

      {day.state === "DESIERTO_TRASLADADO" && (
        <div className="rounded-md border border-warning/40 bg-warning/10 p-2 text-xs flex items-center gap-2">
          <AlertTriangle className="h-3 w-3" />
          Día desierto — bolsa trasladada al siguiente día.
        </div>
      )}
      {day.state === "DESIERTO_FINAL" && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs flex items-center gap-2">
          <AlertTriangle className="h-3 w-3" />
          Día sin ganador.
        </div>
      )}

      <RankingList rankings={day.rankings} getRankBadge={getRankBadge} emptyText="Sin capturas en este día" />
    </div>
  );
}

function GeneralPanel({
  rankings,
  getRankBadge,
}: {
  rankings: PescadorRanking[];
  getRankBadge: (r: number) => JSX.Element;
}) {
  return (
    <div className="space-y-2 pt-2">
      <p className="text-xs text-muted-foreground">
        Acumulado de ambos días — referencia, no determina la premiación.
      </p>
      <RankingList rankings={rankings} getRankBadge={getRankBadge} emptyText="Sin capturas registradas" />
    </div>
  );
}

function RankingList({
  rankings,
  getRankBadge,
  emptyText,
}: {
  rankings: PescadorRanking[];
  getRankBadge: (r: number) => JSX.Element;
  emptyText: string;
}) {
  if (rankings.length === 0) {
    return <div className="text-center py-4 text-muted-foreground text-sm">{emptyText}</div>;
  }
  return (
    <div className="max-h-72 overflow-y-auto space-y-2">
      {rankings.map((p, idx) => (
        <div
          key={p.participanteId}
          className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${
            idx < 3
              ? "bg-gradient-to-r from-muted/80 to-muted/30 border border-muted-foreground/10"
              : "bg-muted/30 hover:bg-muted/50"
          }`}
        >
          <div className="flex-shrink-0">{getRankBadge(idx + 1)}</div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate">{p.nombre}</p>
            {p.equipoNombre && (
              <p className="text-xs text-muted-foreground truncate">{p.equipoNombre}</p>
            )}
          </div>
          <div className="text-right flex-shrink-0">
            <p className="font-bold text-primary">{p.puntos}</p>
            <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
              <Fish className="h-3 w-3" />
              {p.capturas}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default Pollas;
