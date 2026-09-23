import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Loader2,
  RefreshCw,
  Search,
  FileText,
  Gauge,
  CreditCard,
  ClipboardList,
  Target,
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface Kpis {
  desde: string;
  eventos_total: number;
  errores_total: number;
  sesiones_total: number;
  sesiones_con_error: number;
  usuarios_afectados: number;
  subidas_ok: number;
  subidas_primer_intento: number;
  subidas_fallidas: number;
  subidas_reintento: number;
  upload_ms_promedio: number | null;
  versiones: Record<string, number>;
  incidentes_nuevos: number;
  incidentes_revision: number;
  incidentes_resueltos: number;
  incidentes_reaparecidos: number;
  capturas_total: number;
  capturas_total_liberacion?: number;
  capturas_sin_media: number;
  capturas_sin_media_rechazadas?: number;
  capturas_sin_media_validas?: number;
  capturas_rechazadas: number;
  capturas_rechazadas_app?: number;
  capturas_rechazadas_reglamento?: number;
  capturas_juez?: number;
  capturas_juez_base?: number;
  usuarios_desactualizados?: {
    user_id: string;
    nombre: string;
    email: string | null;
    telefono: string | null;
    equipo: string | null;
    version: string | null;
    ultima_vez: string;
  }[];
  torneo_nombre?: string | null;
  validacion_min_promedio: number | null;
  validadas_bajo_30min: number;
  validadas_total: number;
  // Desempeño técnico
  sesiones_con_pantalla_rota?: number;
  carga_inicial_p50?: number | null;
  carga_inicial_p95?: number | null;
  pantallas?: Record<string, number>;
  api_total?: number;
  api_error?: number;
  api_lentas?: number;
  api_ms_p50?: number | null;
  api_ms_p95?: number | null;
  errores_por_area?: Record<string, number>;
  incidentes_por_area?: Record<string, number>;
  perdidas_senal?: number;
  sesiones_instalada?: number;
  sesiones_navegador?: number;
  version_actual?: string | null;
  usuarios_version_actual?: number;
  usuarios_activos?: number;
  avisos_version_vieja?: number;
  // Dinero e inscripciones
  pagos_intento?: number;
  pagos_error?: number;
  inscripcion_inicio?: number;
  inscripcion_exito?: number;
  inscripcion_error?: number;
}

const AREAS: Record<string, string> = {
  tecnico: "Técnico",
  dinero: "Dinero",
  inscripcion: "Inscripciones",
  captura: "Capturas",
  jueceo: "Jueceo",
};

interface Incidente {
  id: string;
  huella: string;
  tipo: string;
  nivel: string;
  titulo: string;
  pantalla: string | null;
  mensaje: string | null;
  detalle_ejemplo: Record<string, unknown> | null;
  estado: string;
  ocurrencias: number;
  usuarios_afectados: number;
  primera_vez: string;
  ultima_vez: string;
  reaparecido: boolean;
  area?: string | null;
}

interface EventoDetalle {
  id: string;
  created_at: string;
  tipo: string;
  nivel: string;
  pantalla: string | null;
  mensaje: string | null;
  detalle: Record<string, unknown> | null;
  app_version: string | null;
  plataforma: string | null;
  conexion: string | null;
  user_agent: string | null;
  user_id: string | null;
  equipo_id: string | null;
}

const ESTADOS: Record<string, { label: string; className: string }> = {
  NUEVO: { label: "Nuevo", className: "bg-destructive text-destructive-foreground" },
  EN_REVISION: { label: "En revisión", className: "bg-amber-500 text-white" },
  RESUELTO: { label: "Resuelto", className: "bg-emerald-600 text-white" },
  IGNORADO: { label: "Ignorado", className: "bg-muted text-muted-foreground" },
};

const RANGOS = [
  { label: "Últimas 24 horas", horas: 24 },
  { label: "Últimos 7 días", horas: 24 * 7 },
  { label: "Últimos 30 días", horas: 24 * 30 },
  { label: "Últimos 90 días", horas: 24 * 90 },
];

function pct(parte: number, total: number): number | null {
  if (!total) return null;
  return Math.round((parte / total) * 1000) / 10;
}

interface Explicacion {
  /** Qué mide el indicador, en una frase. */
  que: string;
  /** Cómo se calcula, en palabras. */
  formula: string;
  /** Qué queda fuera del cálculo y por qué. */
  excluye?: string;
  /** De dónde salen los datos y a qué periodo corresponden. */
  fuente: string;
  /** Números reales que forman el resultado. */
  numeros?: string;
}

interface MetaProps {
  titulo: string;
  valor: number | null;
  unidad?: string;
  meta: number;
  mayorEsMejor: boolean;
  /** Umbral intermedio (amarillo). Por omisión: meta × 0.8 o meta × 2. */
  metaAlerta?: number;
  detalle?: string;
  explica?: Explicacion;
  /** Sin semáforo: el indicador sólo informa, no hay meta que cumplir. */
  informativo?: boolean;
  /** De dónde salen los datos: del torneo, del registro de la app, o ambos. */
  origen?: "torneo" | "telemetria" | "mixto";
  /** Texto del badge cuando el origen es el registro de la app. */
  origenLabel?: string;
}

function MetaCard({
  titulo,
  valor,
  unidad = "%",
  meta,
  mayorEsMejor,
  metaAlerta,
  detalle,
  explica,
  informativo = false,
  origen,
  origenLabel,
}: MetaProps) {
  const [abierto, setAbierto] = useState(false);
  const sinDatos = valor === null || Number.isNaN(valor);
  const umbralAlerta = metaAlerta ?? (mayorEsMejor ? meta * 0.8 : meta === 0 ? 1 : meta * 2);
  const umbralAlertaTxt = Math.round(umbralAlerta * 100) / 100;

  const estado: "ok" | "alerta" | "falla" | null = sinDatos
    ? null
    : informativo
      ? null
      : mayorEsMejor
        ? valor! >= meta
          ? "ok"
          : valor! >= umbralAlerta
            ? "alerta"
            : "falla"
        : valor! <= meta
          ? "ok"
          : valor! <= umbralAlerta
            ? "alerta"
            : "falla";

  const color =
    estado === "ok"
      ? "bg-emerald-500"
      : estado === "alerta"
        ? "bg-amber-500"
        : estado === "falla"
          ? "bg-destructive"
          : "bg-muted";
  const textoColor =
    estado === "ok"
      ? "text-emerald-500"
      : estado === "alerta"
        ? "text-amber-500"
        : estado === "falla"
          ? "text-destructive"
          : "";
  const bordeColor =
    estado === "ok"
      ? "border-emerald-500/40"
      : estado === "alerta"
        ? "border-amber-500/50"
        : estado === "falla"
          ? "border-destructive/50"
          : "";
  const etiqueta =
    estado === "ok"
      ? "Bien"
      : estado === "alerta"
        ? "Atención"
        : estado === "falla"
          ? "Fuera de meta"
          : null;

  const rangos = informativo
    ? null
    : mayorEsMejor
      ? `Verde: ${meta}${unidad} o más. Amarillo: entre ${umbralAlertaTxt}${unidad} y ${meta}${unidad}. Rojo: menos de ${umbralAlertaTxt}${unidad}.`
      : `Verde: ${meta}${unidad} o menos. Amarillo: entre ${meta}${unidad} y ${umbralAlertaTxt}${unidad}. Rojo: más de ${umbralAlertaTxt}${unidad}.`;

  const origenTexto =
    origen === "torneo"
      ? "Torneo"
      : origen === "mixto"
        ? "Mixto"
        : origen === "telemetria"
          ? origenLabel || "Registro de la app"
          : null;
  const origenClase =
    origen === "torneo"
      ? "border-primary/40 text-primary"
      : origen === "mixto"
        ? "border-muted-foreground/40 text-muted-foreground"
        : "border-amber-500/40 text-amber-600 dark:text-amber-500";

  return (
    <>
      <button
        type="button"
        onClick={() => explica && setAbierto(true)}
        className={`rounded-lg border p-3 flex flex-col gap-1 text-left w-full ${bordeColor} ${
          explica ? "hover:border-primary hover:bg-muted/40 transition-colors" : "cursor-default"
        }`}
      >
        <div className="flex items-start justify-between gap-2 w-full">
          <span className={`text-2xl font-bold tabular-nums ${textoColor}`}>
            {sinDatos ? "—" : `${valor}${unidad}`}
          </span>
          {!informativo && <span className={`h-2.5 w-2.5 rounded-full mt-2 ${color}`} />}
        </div>
        <span className="text-xs font-medium uppercase tracking-wide leading-tight">{titulo}</span>
        <span className="text-[11px] text-muted-foreground">
          {informativo ? "Informativo" : `Meta: ${mayorEsMejor ? "≥" : "≤"} ${meta}${unidad}`}
          {etiqueta ? ` · ${etiqueta}` : ""}
          {detalle ? ` · ${detalle}` : ""}
        </span>
        {origenTexto && (
          <span
            className={`mt-1 self-start rounded-full border px-2 py-0.5 text-[10px] leading-none ${origenClase}`}
          >
            {origenTexto}
          </span>
        )}
      </button>

      {explica && (
        <Dialog open={abierto} onOpenChange={setAbierto}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{titulo}</DialogTitle>
              <DialogDescription>{explica.que}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 text-sm">
              <div className="rounded-lg border p-3 flex items-center justify-between">
                <span className="text-muted-foreground">Resultado actual</span>
                <span className={`text-xl font-bold tabular-nums ${textoColor}`}>
                  {sinDatos ? "sin datos" : `${valor}${unidad}`}
                </span>
              </div>
              <div>
                <p className="font-medium mb-1">Cómo se calcula</p>
                <p className="text-muted-foreground">{explica.formula}</p>
              </div>
              {explica.numeros && (
                <div>
                  <p className="font-medium mb-1">Números de este momento</p>
                  <p className="text-muted-foreground">{explica.numeros}</p>
                </div>
              )}
              {explica.excluye && (
                <div>
                  <p className="font-medium mb-1">Qué no se cuenta</p>
                  <p className="text-muted-foreground">{explica.excluye}</p>
                </div>
              )}
              <div>
                <p className="font-medium mb-1">De dónde salen los datos</p>
                {origenTexto && (
                  <p className="mb-1">
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] ${origenClase}`}>
                      {origenTexto}
                    </span>
                  </p>
                )}
                <p className="text-muted-foreground">{explica.fuente}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3 space-y-1">
                {informativo ? (
                  <p>Este indicador es informativo: no tiene meta ni semáforo.</p>
                ) : (
                  <>
                    <p>
                      Meta: {mayorEsMejor ? "mínimo" : "máximo"} {meta}
                      {unidad}.{" "}
                      {sinDatos
                        ? "Todavía no hay datos suficientes."
                        : estado === "ok"
                          ? "La meta se está cumpliendo."
                          : estado === "alerta"
                            ? "Está cerca de la meta, conviene vigilarlo."
                            : "Está claramente fuera de la meta."}
                    </p>
                    <p className="text-muted-foreground">{rangos}</p>
                  </>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}


export function AppMonitorPanel() {
  const [horas, setHoras] = useState(24 * 7);
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [incidentes, setIncidentes] = useState<Incidente[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<string>("ABIERTOS");
  const [filtroArea, setFiltroArea] = useState<string>("TODAS");
  const [verDesactualizados, setVerDesactualizados] = useState(false);
  const [analizando, setAnalizando] = useState(false);
  const [reporteTorneo, setReporteTorneo] = useState<string | null>(null);
  const [generandoReporte, setGenerandoReporte] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [seleccion, setSeleccion] = useState<Incidente | null>(null);
  const [eventos, setEventos] = useState<EventoDetalle[]>([]);
  const [reporte, setReporte] = useState("");
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [telemetriaDesde, setTelemetriaDesde] = useState<string | null>(null);
  const [sinVideoEquipos, setSinVideoEquipos] = useState<{ equipos: number; rechazos: number } | null>(null);

  const desde = useMemo(
    () => new Date(Date.now() - horas * 3600 * 1000).toISOString(),
    [horas],
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [kpiRes, incRes, primerEvento] = await Promise.all([
        supabase.rpc("get_app_kpis", { _desde: desde }),
        supabase
          .from("app_incidentes")
          .select("*")
          .order("ultima_vez", { ascending: false })
          .limit(200),
        supabase
          .from("app_eventos")
          .select("created_at")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
      ]);

      if (kpiRes.error) throw kpiRes.error;
      if (incRes.error) throw incRes.error;

      setKpis(kpiRes.data as unknown as Kpis);
      setIncidentes((incRes.data || []) as unknown as Incidente[]);
      setTelemetriaDesde(primerEvento.data?.created_at ?? null);
      try {
        const { data: t } = await supabase
          .from("torneos").select("id").eq("activo", true).eq("es_prueba", false).limit(1).maybeSingle();
        if (t?.id) {
          const { data: rech } = await supabase
            .from("capturas")
            .select("equipo_id, media_url, captura_media(id)")
            .eq("torneo_id", t.id).eq("estado", "RECHAZADO").eq("tipo", "LIBERACION");
          const sin = (rech || []).filter(
            (c: { media_url: string | null; captura_media: unknown[] | null }) =>
              !c.media_url && !(c.captura_media && c.captura_media.length),
          );
          setSinVideoEquipos({ equipos: new Set(sin.map((c) => c.equipo_id)).size, rechazos: sin.length });
        }
      } catch { /* informativo */ }
    } catch (e) {
      const err = e as { message?: string };
      toast.error(err?.message || "No se pudo cargar el monitoreo");
    } finally {
      setCargando(false);
    }
  }, [desde]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const incidentesFiltrados = useMemo(() => {
    let lista = incidentes;
    if (filtroArea !== "TODAS") lista = lista.filter((i) => (i.area || "tecnico") === filtroArea);
    if (filtroEstado === "TODOS") return lista;
    if (filtroEstado === "ABIERTOS") return lista.filter((i) => i.estado === "NUEVO" || i.estado === "EN_REVISION");
    return lista.filter((i) => i.estado === filtroEstado);
  }, [incidentes, filtroEstado, filtroArea]);

  const analizarAhora = async () => {
    setAnalizando(true);
    try {
      const { data, error } = await supabase.rpc("detectar_incidentes_datos" as never);
      if (error) throw error;
      const res = data as unknown as { hallazgos?: number };
      toast.success(
        res?.hallazgos
          ? `Revisión terminada: ${res.hallazgos} situaciones detectadas`
          : "Revisión terminada: sin hallazgos nuevos",
      );
      void cargar();
    } catch (e) {
      const err = e as { message?: string };
      toast.error(err?.message || "No se pudo correr la revisión");
    } finally {
      setAnalizando(false);
    }
  };

  const generarReporteTorneo = async () => {
    setGenerandoReporte(true);
    try {
      const { data, error } = await supabase.rpc("get_reporte_torneo" as never, { _torneo_id: null } as never);
      if (error) throw error;
      setReporteTorneo(construirReporteTorneo(data as unknown as Record<string, any>));
    } catch (e) {
      const err = e as { message?: string };
      toast.error(err?.message || "No se pudo generar el reporte del torneo");
    } finally {
      setGenerandoReporte(false);
    }
  };

  const abrirIncidente = async (inc: Incidente) => {
    setSeleccion(inc);
    setNota("");
    setEventos([]);
    setReporte("");
    const { data, error } = await supabase
      .from("app_eventos")
      .select("*")
      .eq("incidente_id", inc.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) {
      toast.error("No se pudieron cargar los eventos del incidente");
      return;
    }
    const evs = (data || []) as unknown as EventoDetalle[];
    setEventos(evs);
    setReporte(construirReporte(inc, evs));
  };

  const construirReporte = (inc: Incidente, evs: EventoDetalle[]): string => {
    const ultimo = evs[0];
    const versiones = Array.from(new Set(evs.map((e) => e.app_version || "desconocida")));
    const plataformas = Array.from(new Set(evs.map((e) => e.plataforma || "desconocida")));
    const conexiones = Array.from(new Set(evs.map((e) => e.conexion || "desconocida")));
    const equipos = Array.from(new Set(evs.map((e) => e.equipo_id).filter(Boolean)));
    const usuarios = Array.from(new Set(evs.map((e) => e.user_id).filter(Boolean)));

    return [
      `# Reporte de incidente — ${inc.titulo}`,
      "",
      `- Identificador: ${inc.id}`,
      `- Huella de agrupación: ${inc.huella}`,
      `- Área: ${AREAS[inc.area || "tecnico"] ?? "Técnico"}`,
      `- Tipo de evento: ${inc.tipo}`,
      `- Nivel: ${inc.nivel}`,
      `- Estado actual: ${ESTADOS[inc.estado]?.label ?? inc.estado}${inc.reaparecido ? " (reapareció después de darse por resuelto)" : ""}`,
      `- Pantalla: ${inc.pantalla || "no reportada"}`,
      `- Primera vez: ${format(new Date(inc.primera_vez), "dd MMM yyyy HH:mm", { locale: es })}`,
      `- Última vez: ${format(new Date(inc.ultima_vez), "dd MMM yyyy HH:mm", { locale: es })}`,
      `- Ocurrencias: ${inc.ocurrencias} · Usuarios afectados: ${inc.usuarios_afectados}`,
      `- Versiones de la app: ${versiones.join(", ") || "n/d"}`,
      `- Plataformas: ${plataformas.join(", ") || "n/d"}`,
      `- Conexión: ${conexiones.join(", ") || "n/d"}`,
      `- Equipos afectados (ids): ${equipos.join(", ") || "n/d"}`,
      `- Usuarios afectados (ids): ${usuarios.join(", ") || "n/d"}`,
      "",
      "## Mensaje de error",
      "```",
      inc.mensaje || "(sin mensaje)",
      "```",
      "",
      "## Detalle técnico del último evento",
      "```json",
      JSON.stringify(ultimo?.detalle ?? inc.detalle_ejemplo ?? {}, null, 2),
      "```",
      "",
      "## Navegador / dispositivo",
      "```",
      ultimo?.user_agent || "n/d",
      "```",
      "",
      "## Últimos eventos de la misma sesión y tipo",
      ...evs.slice(0, 10).map(
        (e) =>
          `- ${format(new Date(e.created_at), "dd MMM HH:mm:ss", { locale: es })} · ${e.tipo} · ${e.pantalla || "-"} · ${e.mensaje || "-"}`,
      ),
      "",
      "## Qué se necesita",
      "Corregir la causa de esta falla y confirmar que deja de reproducirse.",
    ].join("\n");
  };

  const reporteGeneral = (): string => {
    const abiertos = incidentes.filter((i) => i.estado === "NUEVO" || i.estado === "EN_REVISION");
    return [
      `# Reporte general de incidentes — ${format(new Date(), "dd MMM yyyy HH:mm", { locale: es })}`,
      `Periodo analizado: últimas ${horas} horas`,
      "",
      "## Indicadores",
      `- Eventos registrados: ${kpis?.eventos_total ?? 0}`,
      `- Errores: ${kpis?.errores_total ?? 0}`,
      `- Sesiones: ${kpis?.sesiones_total ?? 0} (con error: ${kpis?.sesiones_con_error ?? 0})`,
      `- Subidas de video exitosas: ${kpis?.subidas_ok ?? 0} · fallidas: ${kpis?.subidas_fallidas ?? 0} · reintentos: ${kpis?.subidas_reintento ?? 0}`,
      `- Capturas sin video: ${kpis?.capturas_sin_media ?? 0} de ${kpis?.capturas_total ?? 0}`,
      "",
      `## Incidentes abiertos (${abiertos.length})`,
      ...abiertos.map(
        (i) =>
          `- [${i.tipo}] ${i.titulo} · ${i.ocurrencias} veces · ${i.usuarios_afectados} usuarios · última vez ${format(new Date(i.ultima_vez), "dd MMM HH:mm", { locale: es })}${i.reaparecido ? " · REAPARECIÓ" : ""}`,
      ),
      "",
      `## Resueltos: ${incidentes.filter((i) => i.estado === "RESUELTO").length}`,
    ].join("\n");
  };

  const copiar = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Reporte copiado. Pégalo en el chat de Lovable.");
    } catch {
      toast.error("No se pudo copiar; descarga el archivo.");
    }
  };

  const descargar = (texto: string, nombre: string) => {
    const blob = new Blob([texto], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cambiarEstado = async (estado: string) => {
    if (!seleccion) return;
    setGuardando(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const update: Record<string, unknown> = { estado };
      if (estado === "RESUELTO") {
        update.resuelto_en = new Date().toISOString();
        update.resuelto_por = userData.user?.id ?? null;
        update.reaparecido = false;
      }
      const { error } = await supabase.from("app_incidentes").update(update).eq("id", seleccion.id);
      if (error) throw error;

      await supabase.from("app_incidente_notas").insert({
        incidente_id: seleccion.id,
        user_id: userData.user?.id ?? null,
        nota: nota || null,
        estado_nuevo: estado,
      });

      toast.success("Incidente actualizado");
      setSeleccion({ ...seleccion, estado });
      setNota("");
      void cargar();
    } catch (e) {
      const err = e as { message?: string };
      toast.error(err?.message || "No se pudo actualizar");
    } finally {
      setGuardando(false);
    }
  };

  const construirReporteTorneo = (d: Record<string, any>): string => {
    if (!d || d.error) return "No se encontró un torneo para reportar.";
    const t = d.torneo || {};
    const p = d.participacion || {};
    const c = d.capturas || {};
    const m = d.media || {};
    const j = d.jueceo || {};
    const $ = (n: number) => `$${((n || 0) / 100).toLocaleString("es-MX")}`;
    return [
      `# Reporte del torneo — ${t.nombre || ""}`,
      `${t.fechas || ""} · ${t.sede || ""} · generado ${format(new Date(), "dd MMM yyyy HH:mm", { locale: es })}`,
      "",
      "## Participación",
      `- Inscripciones pagadas: ${p.inscripciones_pagadas ?? 0} de ${p.inscripciones_total ?? 0}`,
      `- Rechazadas: ${p.inscripciones_rechazadas ?? 0} · sin completar pago: ${p.inscripciones_sin_pagar ?? 0}`,
      `- Pescadores registrados: ${p.participantes ?? 0}`,
      `- Equipos con al menos una captura: ${p.equipos_con_captura ?? 0}`,
      `- Formas de pago: ${Object.entries(p.metodos_pago || {}).map(([k, v]) => `${k}: ${v}`).join(" · ") || "n/d"}`,
      "",
      "## Capturas",
      `- Total: ${c.total ?? 0} · publicadas: ${c.publicadas ?? 0} · rechazadas: ${c.rechazadas ?? 0}`,
      `- Llegaron sin foto ni video: ${c.sin_media ?? 0}`,
      "",
      "### Por día",
      ...((c.por_dia || []) as any[]).map((r) => `- ${r.dia} · ${r.tipo}: ${r.n}`),
      "",
      "### Por especie",
      ...((c.por_especie || []) as any[]).map(
        (r) => `- ${r.especie} (${r.tipo}): ${r.n}${r.con_tag ? ` · ${r.con_tag} con TAG` : ""}`,
      ),
      "",
      "### Motivos de rechazo",
      ...((c.motivos_rechazo || []) as any[]).map((r) => `- ${r.motivo}: ${r.n}`),
      "",
      "## Archivos",
      `- ${m.archivos ?? 0} archivos · ${m.gb_total ?? 0} GB · promedio ${m.promedio_mb ?? 0} MB · mayor ${m.maximo_mb ?? 0} MB`,
      "",
      "## Tiempos del juez",
      `- Mediana ${j.minutos_mediana ?? "—"} min · promedio ${j.minutos_promedio ?? "—"} min`,
      `- Resueltas en menos de 30 min: ${j.bajo_30min ?? 0} de ${j.total ?? 0}`,
      "",
      "## Dinero",
      ...(((d.dinero || {}).por_tipo || []) as any[]).map((r) => `- ${r.tipo}: ${r.n} movimientos · ${$(r.monto)}`),
      `- Total: ${$((d.dinero || {}).total)}`,
      `- Cobros con tarjeta: ${(d.dinero || {}).con_tarjeta ?? 0} (verificados: ${(d.dinero || {}).verificados ?? 0}) · comisiones ${$((d.dinero || {}).comisiones)}`,
      "",
      "### Pollas",
      ...(((d.dinero || {}).pollas || []) as any[]).map((r) => `- ${r.nombre} · ${r.estado}: ${r.n} equipos · ${$(r.monto)}`),
      "",
      "## Equipos con más actividad",
      ...((d.lideres || []) as any[]).map(
        (r) => `- ${r.nombre}: ${r.publicadas} publicadas de ${r.capturas} · ${r.puntos ?? 0} puntos`,
      ),
      "",
      "## Mayores pesajes",
      ...((d.pesajes || []) as any[]).map((r) => `- ${r.nombre} · ${r.especie} · ${r.peso_kg ?? "—"} kg`),
    ].join("\n");
  };

  const subidasTotal = (kpis?.subidas_ok ?? 0) + (kpis?.subidas_fallidas ?? 0);

  const rangoLabel = (RANGOS.find((r) => r.horas === horas)?.label || "").toLowerCase();
  const telemetriaFecha = telemetriaDesde
    ? new Date(telemetriaDesde).toLocaleDateString("es-MX", { day: "numeric", month: "short" })
    : null;
  const origenLabel = telemetriaFecha ? `Desde el ${telemetriaFecha}` : "Registro de la app";
  const periodoTexto = `Se mide desde los teléfonos de quienes usaron la app en el periodo elegido arriba (${rangoLabel}). No depende del torneo${
    telemetriaFecha
      ? ` y sólo existe desde el ${telemetriaFecha}, cuando se instaló el registro de la app: no cubre los días del torneo.`
      : "."
  }`;
  const torneoTexto = `Sale de la base de datos del torneo${kpis?.torneo_nombre ? ` "${kpis.torneo_nombre}"` : " activo"}, con todas sus fechas completas. No incluye torneos de prueba ni torneos anteriores, y no depende del rango de fechas elegido arriba.`;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Rendimiento e incidentes de la app
            </CardTitle>
            <CardDescription>
              Toca cualquier indicador para ver cómo se calcula. Los de capturas y jueceo son
              del torneo{kpis?.torneo_nombre ? ` "${kpis.torneo_nombre}"` : " activo"}; los demás,
              del periodo elegido.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Select value={String(horas)} onValueChange={(v) => setHoras(Number(v))}>
              <SelectTrigger className="w-[170px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RANGOS.map((r) => (
                  <SelectItem key={r.horas} value={String(r.horas)}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={() => void analizarAhora()} disabled={analizando}>
              {analizando ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Search className="h-4 w-4 mr-1" />}
              Analizar ahora
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void generarReporteTorneo()} disabled={generandoReporte}>
              {generandoReporte ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <FileText className="h-4 w-4 mr-1" />}
              Reporte del torneo
            </Button>
            <Button variant="outline" size="icon" onClick={() => void cargar()} disabled={cargando}>
              {cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Tablero de metas */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Target className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold uppercase tracking-wider">Tablero de metas</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetaCard
              titulo="Videos enviados al primer intento"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={pct(kpis?.subidas_primer_intento ?? 0, kpis?.subidas_ok ?? 0)}
              meta={90}
              mayorEsMejor
              detalle={`${kpis?.subidas_ok ?? 0} envíos`}
              explica={{
                que: "De los videos que sí terminaron de subirse, cuántos lo lograron sin tener que reintentar.",
                formula: "Videos subidos al primer intento ÷ videos subidos en total.",
                numeros: `${kpis?.subidas_primer_intento ?? 0} al primer intento de ${kpis?.subidas_ok ?? 0} envíos completados.`,
                excluye: "Los videos que nunca llegaron a subirse no entran aquí; esos están en 'Subidas completadas'.",
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Subidas completadas"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={pct(kpis?.subidas_ok ?? 0, subidasTotal)}
              meta={95}
              mayorEsMejor
              detalle={`${kpis?.subidas_fallidas ?? 0} fallidas`}
              explica={{
                que: "Qué porcentaje de los envíos de video terminaron bien.",
                formula: "Envíos completados ÷ (envíos completados + envíos fallidos).",
                numeros: `${kpis?.subidas_ok ?? 0} completados y ${kpis?.subidas_fallidas ?? 0} fallidos.`,
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Tiempo promedio de subida"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={kpis?.upload_ms_promedio ? Math.round(kpis.upload_ms_promedio / 600) / 100 : null}
              unidad=" min"
              meta={3}
              mayorEsMejor={false}
              explica={{
                que: "Cuánto tarda en promedio un video desde que empieza a enviarse hasta que queda guardado.",
                formula: "Promedio del tiempo de los envíos que terminaron bien.",
                excluye: "Los envíos que fallaron no cuentan, porque nunca terminaron.",
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Liberaciones sin video"
              origen="torneo"
              valor={pct(kpis?.capturas_sin_media ?? 0, kpis?.capturas_total_liberacion ?? 0)}
              meta={5}
              mayorEsMejor={false}
              detalle={`${kpis?.capturas_sin_media ?? 0} de ${kpis?.capturas_total_liberacion ?? 0}${sinVideoEquipos ? ` · ${sinVideoEquipos.equipos} equipos afectados (${sinVideoEquipos.rechazos} rechazos)` : ""}`}
              explica={{
                que: "De todas las liberaciones del torneo, cuántas quedaron sin ningún video o foto adjunta.",
                formula: "Liberaciones sin archivo ÷ total de liberaciones del torneo.",
                numeros: `${kpis?.capturas_sin_media ?? 0} sin video de ${kpis?.capturas_total_liberacion ?? 0} liberaciones · ${kpis?.capturas_sin_media_rechazadas ?? 0} de ellas fueron rechazadas y ${kpis?.capturas_sin_media_validas ?? 0} siguen válidas.${sinVideoEquipos ? ` Las ${sinVideoEquipos.rechazos} rechazadas sin video son de ${sinVideoEquipos.equipos} equipos distintos (un equipo puede tener más de un rechazo).` : ""}`,
                excluye:
                  "No se cuentan los pesajes: se validan en la báscula y no requieren video. Tampoco se cuentan otros torneos ni los torneos de prueba.",
                fuente: torneoTexto,
              }}
            />
            <MetaCard
              titulo="Sesiones sin ningún error"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={pct((kpis?.sesiones_total ?? 0) - (kpis?.sesiones_con_error ?? 0), kpis?.sesiones_total ?? 0)}
              meta={98}
              mayorEsMejor
              detalle={`${kpis?.sesiones_total ?? 0} sesiones`}
              explica={{
                que: "De cada vez que alguien usó la app, en cuántas no ocurrió ninguna falla.",
                formula: "(Sesiones totales − sesiones con al menos un error) ÷ sesiones totales.",
                numeros: `${kpis?.sesiones_con_error ?? 0} con error de ${kpis?.sesiones_total ?? 0} sesiones.`,
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Validadas en menos de 30 min"
              origen="torneo"
              valor={pct(kpis?.validadas_bajo_30min ?? 0, kpis?.validadas_total ?? 0)}
              meta={90}
              mayorEsMejor
              detalle={`prom. ${kpis?.validacion_min_promedio ?? "—"} min`}
              explica={{
                que: "Qué tan rápido resuelve el juez las capturas que le llegan.",
                formula:
                  "Capturas resueltas en 30 minutos o menos ÷ capturas resueltas (publicadas, validadas o rechazadas). El tiempo se mide desde que se registró hasta la última vez que se tocó.",
                numeros: `${kpis?.validadas_bajo_30min ?? 0} de ${kpis?.validadas_total ?? 0} resueltas · promedio ${kpis?.validacion_min_promedio ?? "—"} min.`,
                excluye: "Las capturas que siguen en espera no cuentan hasta que el juez las resuelve.",
                fuente: torneoTexto,
              }}
            />
            <MetaCard
              titulo="Liberaciones que subió el juez"
              origen="torneo"
              valor={pct(kpis?.capturas_juez ?? 0, kpis?.capturas_juez_base ?? 0)}
              meta={10}
              metaAlerta={25}
              mayorEsMejor={false}
              detalle={`${kpis?.capturas_juez ?? 0} de ${kpis?.capturas_juez_base ?? 0}`}
              explica={{
                que: "De todas las liberaciones que sí tienen video, en cuántas el juez tuvo que crear y subir todo manualmente porque el equipo no logró hacerlo desde su teléfono.",
                formula:
                  "Liberaciones con video cuyos archivos fueron subidos en su totalidad por la cuenta del juez ÷ liberaciones del torneo que tienen video (aprobadas o rechazadas).",
                numeros: `${kpis?.capturas_juez ?? 0} subidas por completo por el juez de ${kpis?.capturas_juez_base ?? 0} liberaciones con video.`,
                excluye:
                  "No cuentan las liberaciones sin video ni los videos complementarios que el juez agregó a capturas que el equipo sí subió. Se identifica por la cuenta que subió cada archivo.",
                fuente: torneoTexto,
              }}
            />

            <MetaCard
              titulo="Errores por sesión"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={
                kpis?.sesiones_total
                  ? Math.round(((kpis.errores_total ?? 0) / kpis.sesiones_total) * 100) / 100
                  : null
              }
              unidad=""
              meta={0.2}
              mayorEsMejor={false}
              detalle={`${kpis?.errores_total ?? 0} errores`}
              explica={{
                que: "Cuántas fallas ocurren, en promedio, cada vez que alguien usa la app.",
                formula: "Errores registrados ÷ sesiones totales.",
                numeros: `${kpis?.errores_total ?? 0} errores en ${kpis?.sesiones_total ?? 0} sesiones.`,
                fuente: periodoTexto,
              }}
            />
          </div>
        </div>

        {/* Desempeño técnico */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Gauge className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold uppercase tracking-wider">Desempeño técnico</h3>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            {telemetriaFecha
              ? `Todo este bloque se empezó a medir el ${telemetriaFecha}, cuando se instaló el registro de la app: no cubre los días del torneo.`
              : "Este bloque se mide desde el registro de la app, no desde los datos del torneo."}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetaCard
              titulo="Apertura de la app"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={kpis?.carga_inicial_p50 ? Math.round(kpis.carga_inicial_p50 / 100) / 10 : null}
              unidad=" s"
              meta={3}
              mayorEsMejor={false}
              detalle={kpis?.carga_inicial_p95 ? `lento: ${Math.round(kpis.carga_inicial_p95 / 100) / 10} s` : undefined}
              explica={{
                que: "Cuánto tarda la app en quedar lista al abrirla.",
                formula:
                  "Tiempo del usuario típico: la mitad de las aperturas tardó menos de este número. Aparte se muestra el caso lento (solo 5 de cada 100 tardan más).",
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Respuesta del servidor"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={kpis?.api_ms_p50 ? Math.round(kpis.api_ms_p50 / 100) / 10 : null}
              unidad=" s"
              meta={2}
              mayorEsMejor={false}
              detalle={`${kpis?.api_lentas ?? 0} lentas`}
              explica={{
                que: "Cuánto tarda el servidor en contestar una operación (guardar, consultar, cobrar).",
                formula: "Tiempo del caso típico de todas las operaciones medidas. 'Lentas' son las que pasaron de 3 segundos.",
                numeros: `${kpis?.api_lentas ?? 0} operaciones lentas de ${kpis?.api_total ?? 0} medidas.`,
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Operaciones con falla"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={pct(kpis?.api_error ?? 0, kpis?.api_total ?? 0)}
              meta={1}
              mayorEsMejor={false}
              detalle={`${kpis?.api_error ?? 0} de ${kpis?.api_total ?? 0}`}
              explica={{
                que: "Qué porcentaje de las operaciones contra el servidor terminó en error.",
                formula: "Operaciones con error ÷ operaciones totales.",
                numeros: `${kpis?.api_error ?? 0} con error de ${kpis?.api_total ?? 0}.`,
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Teléfonos en la versión nueva"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={pct(kpis?.usuarios_version_actual ?? 0, kpis?.usuarios_activos ?? 0)}
              meta={95}
              mayorEsMejor
              detalle={kpis?.version_actual ? `v ${kpis.version_actual}` : undefined}
              explica={{
                que: "Cuántos usuarios traen la versión más reciente de la app.",
                formula: "Usuarios con la última versión publicada ÷ usuarios activos.",
                numeros: `${kpis?.usuarios_version_actual ?? 0} de ${kpis?.usuarios_activos ?? 0} usuarios${kpis?.version_actual ? ` · versión ${kpis.version_actual}` : ""}.`,
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Sesiones sin pantalla rota"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={pct((kpis?.sesiones_total ?? 0) - (kpis?.sesiones_con_pantalla_rota ?? 0), kpis?.sesiones_total ?? 0)}
              meta={99}
              mayorEsMejor
              explica={{
                que: "En cuántos usos de la app no se congeló ni se quedó en blanco ninguna pantalla.",
                formula: "(Sesiones totales − sesiones con pantalla rota) ÷ sesiones totales.",
                numeros: `${kpis?.sesiones_con_pantalla_rota ?? 0} con pantalla rota de ${kpis?.sesiones_total ?? 0} sesiones.`,
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Pérdidas de señal"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={kpis?.perdidas_senal ?? 0}
              unidad=""
              meta={20}
              mayorEsMejor={false}
              explica={{
                que: "Cuántas veces un teléfono se quedó sin internet mientras usaba la app.",
                formula: "Conteo de avisos de conexión perdida.",
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Avisos de versión vieja"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={kpis?.avisos_version_vieja ?? 0}
              unidad=""
              meta={5}
              mayorEsMejor={false}
              explica={{
                que: "Cuántas veces la app detectó que un teléfono traía una copia vieja guardada.",
                formula: "Conteo de avisos de versión desactualizada.",
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Uso con la app instalada"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={pct(kpis?.sesiones_instalada ?? 0, (kpis?.sesiones_instalada ?? 0) + (kpis?.sesiones_navegador ?? 0))}
              meta={50}
              mayorEsMejor
              detalle={`${kpis?.sesiones_navegador ?? 0} en navegador`}
              explica={{
                que: "Cuántos entran con la app instalada en su pantalla de inicio y cuántos desde el navegador.",
                formula: "Sesiones con la app instalada ÷ (instaladas + navegador).",
                numeros: `${kpis?.sesiones_instalada ?? 0} instaladas y ${kpis?.sesiones_navegador ?? 0} en navegador.`,
                fuente: periodoTexto,
              }}
            />
          </div>
          {kpis?.pantallas && Object.keys(kpis.pantallas).length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {Object.entries(kpis.pantallas).map(([nombre, ms]) => (
                <Badge key={nombre} variant="outline">
                  {nombre}: {Math.round(Number(ms) / 100) / 10} s
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Dinero */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <CreditCard className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold uppercase tracking-wider">Dinero</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetaCard
              titulo="Intentos de pago con falla"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={pct(kpis?.pagos_error ?? 0, kpis?.pagos_intento ?? 0)}
              meta={5}
              mayorEsMejor={false}
              detalle={`${kpis?.pagos_intento ?? 0} intentos`}
              explica={{
                que: "De cada vez que alguien intentó pagar, en cuántas se cayó el proceso.",
                formula: "Intentos de pago con error ÷ intentos de pago.",
                numeros: `${kpis?.pagos_error ?? 0} con falla de ${kpis?.pagos_intento ?? 0} intentos.`,
                excluye: "Un pago que el usuario abandona sin error no cuenta como falla.",
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Fallas registradas en dinero"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={kpis?.errores_por_area?.dinero ?? 0}
              unidad=""
              meta={0}
              mayorEsMejor={false}
              explica={{
                que: "Cuántas fallas ocurrieron en pagos, comprobantes, reembolsos o transferencias.",
                formula: "Conteo de errores marcados como del área de dinero.",
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Incidentes abiertos de dinero"
              origen="mixto"
              valor={kpis?.incidentes_por_area?.dinero ?? 0}
              unidad=""
              meta={0}
              mayorEsMejor={false}
              explica={{
                que: "Problemas de dinero agrupados que siguen sin resolverse.",
                formula: "Conteo de incidentes del área de dinero en estado Nuevo o En revisión.",
                fuente: "Lista de incidentes de abajo. No depende del rango de fechas: cuenta todo lo que sigue abierto.",
              }}
            />
            <MetaCard
              titulo="Incidentes abiertos de inscripción"
              origen="mixto"
              valor={kpis?.incidentes_por_area?.inscripcion ?? 0}
              unidad=""
              meta={0}
              mayorEsMejor={false}
              explica={{
                que: "Problemas de inscripción agrupados que siguen sin resolverse.",
                formula: "Conteo de incidentes del área de inscripción en estado Nuevo o En revisión.",
                fuente: "Lista de incidentes de abajo. No depende del rango de fechas: cuenta todo lo que sigue abierto.",
              }}
            />
          </div>
        </div>

        {/* Inscripciones y capturas */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <ClipboardList className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold uppercase tracking-wider">Inscripciones y capturas</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetaCard
              titulo="Inscripciones terminadas"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={pct(kpis?.inscripcion_exito ?? 0, kpis?.inscripcion_inicio ?? 0)}
              meta={70}
              mayorEsMejor
              detalle={`${kpis?.inscripcion_inicio ?? 0} iniciadas`}
              explica={{
                que: "De cada 100 personas que empiezan a inscribirse, cuántas llegan al pago confirmado.",
                formula: "Personas que terminaron la inscripción ÷ personas que la empezaron.",
                numeros: `${kpis?.inscripcion_exito ?? 0} terminadas de ${kpis?.inscripcion_inicio ?? 0} iniciadas.`,
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Fallas al inscribirse"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={kpis?.inscripcion_error ?? 0}
              unidad=""
              meta={0}
              mayorEsMejor={false}
              explica={{
                que: "Cuántas veces la inscripción no se pudo guardar.",
                formula: "Conteo de errores durante el registro de equipo o integrantes.",
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Fallas al registrar captura"
              origen="telemetria"
              origenLabel={origenLabel}
              valor={kpis?.errores_por_area?.captura ?? 0}
              unidad=""
              meta={0}
              mayorEsMejor={false}
              explica={{
                que: "Cuántas veces falló el registro de una captura o el envío de su video.",
                formula: "Conteo de errores marcados como del área de capturas.",
                fuente: periodoTexto,
              }}
            />
            <MetaCard
              titulo="Rechazos por falla o duplicado"
              origen="torneo"
              valor={pct(kpis?.capturas_rechazadas_app ?? 0, kpis?.capturas_total ?? 0)}
              meta={5}
              metaAlerta={10}
              mayorEsMejor={false}
              detalle={`${kpis?.capturas_rechazadas_app ?? 0} de ${kpis?.capturas_total ?? 0}`}
              explica={{
                que: "Capturas que el juez rechazó porque el aviso se envió repetido o porque la app no dejó subir el video.",
                formula:
                  "Rechazos cuyo motivo habla de aviso duplicado, video ya validado o video que no se pudo subir ÷ total de capturas del torneo.",
                numeros: `${kpis?.capturas_rechazadas_app ?? 0} de ${kpis?.capturas_total ?? 0} capturas.`,
                excluye:
                  "No cuentan los rechazos por reglamento (no presentarse a báscula, falta el objeto del día, especie no visible, talla menor): no son falla de la app.",
                fuente: torneoTexto,
              }}
            />
            <MetaCard
              titulo="Rechazos por reglamento"
              origen="torneo"
              valor={pct(kpis?.capturas_rechazadas_reglamento ?? 0, kpis?.capturas_total ?? 0)}
              meta={0}
              mayorEsMejor={false}
              informativo
              detalle={`${kpis?.capturas_rechazadas_reglamento ?? 0} de ${kpis?.capturas_total ?? 0}`}
              explica={{
                que: "Capturas rechazadas por no cumplir el reglamento del torneo.",
                formula:
                  "Rechazos que no son por duplicado ni por falla al subir ÷ total de capturas del torneo.",
                numeros: `${kpis?.capturas_rechazadas_reglamento ?? 0} de ${kpis?.capturas_total ?? 0} capturas · ${kpis?.capturas_rechazadas ?? 0} rechazos en total.`,
                fuente: torneoTexto,
              }}
            />
          </div>
        </div>

        {/* Versiones activas */}
        {kpis && Object.keys(kpis.versiones || {}).length > 0 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold uppercase tracking-wider">Versiones activas</h3>
              {(kpis.usuarios_desactualizados?.length ?? 0) > 0 && (
                <Button size="sm" variant="outline" onClick={() => setVerDesactualizados(true)}>
                  Ver quién tiene versión vieja ({kpis.usuarios_desactualizados!.length})
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(kpis.versiones).map(([v, c]) => (
                <Badge key={v} variant={v === kpis.version_actual ? "default" : "secondary"}>
                  {v}: {c} usuarios
                </Badge>
              ))}
            </div>
          </div>
        )}

        <Dialog open={verDesactualizados} onOpenChange={setVerDesactualizados}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Usuarios con versión vieja</DialogTitle>
              <DialogDescription>
                Personas que usaron la app en el periodo elegido y no traen la versión más nueva.
                Pídeles que abran la app y toquen "Actualizar ahora".
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-[50vh] overflow-y-auto space-y-2">
              {(kpis?.usuarios_desactualizados || []).map((u) => (
                <div key={u.user_id} className="rounded-lg border p-3 text-sm">
                  <p className="font-medium">
                    {u.nombre}
                    {u.equipo ? ` · ${u.equipo}` : ""}
                  </p>
                  <p className="text-muted-foreground">
                    {[u.telefono, u.email].filter(Boolean).join(" · ") || "Sin contacto registrado"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Última vez: {format(new Date(u.ultima_vez), "d MMM HH:mm", { locale: es })}
                  </p>
                </div>
              ))}
              {(kpis?.usuarios_desactualizados?.length ?? 0) === 0 && (
                <p className="text-sm text-muted-foreground">Todos están en la versión más nueva.</p>
              )}
            </div>
            <Button
              variant="outline"
              onClick={() => {
                const texto = (kpis?.usuarios_desactualizados || [])
                  .map(
                    (u) =>
                      `${u.nombre}${u.equipo ? ` (${u.equipo})` : ""} · ${u.telefono || "sin teléfono"} · ${u.email || "sin correo"} · última vez ${format(new Date(u.ultima_vez), "d MMM HH:mm", { locale: es })}`,
                  )
                  .join("\n");
                void navigator.clipboard.writeText(texto);
                toast.success("Lista copiada");
              }}
            >
              <ClipboardCopy className="h-4 w-4 mr-2" />
              Copiar lista
            </Button>
          </DialogContent>
        </Dialog>


        {/* Incidentes */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              Incidentes
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={filtroArea} onValueChange={setFiltroArea}>
                <SelectTrigger className="w-[150px] h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODAS">Todas las áreas</SelectItem>
                  {Object.entries(AREAS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {["ABIERTOS", "NUEVO", "EN_REVISION", "RESUELTO", "IGNORADO", "TODOS"].map((e) => (
                <Button
                  key={e}
                  size="sm"
                  variant={filtroEstado === e ? "default" : "outline"}
                  onClick={() => setFiltroEstado(e)}
                >
                  {e === "ABIERTOS" ? "Abiertos" : e === "TODOS" ? "Todos" : ESTADOS[e]?.label ?? e}
                </Button>
              ))}
              <Button size="sm" variant="secondary" onClick={() => void copiar(reporteGeneral())}>
                <ClipboardCopy className="h-4 w-4 mr-1" />
                Reporte general
              </Button>
            </div>
          </div>

          {incidentesFiltrados.length === 0 ? (
            <div className="text-sm text-muted-foreground border rounded-lg p-6 text-center flex flex-col items-center gap-2">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              No hay incidentes en este filtro.
            </div>
          ) : (
            <div className="space-y-2">
              {incidentesFiltrados.map((inc) => (
                <button
                  key={inc.id}
                  onClick={() => void abrirIncidente(inc)}
                  className="w-full text-left rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <Badge className={ESTADOS[inc.estado]?.className}>{ESTADOS[inc.estado]?.label ?? inc.estado}</Badge>
                    <Badge variant="outline">{AREAS[inc.area || "tecnico"] ?? "Técnico"}</Badge>
                    <Badge variant="outline">{inc.tipo}</Badge>
                    {inc.reaparecido && <Badge variant="destructive">Reapareció</Badge>}
                    <span className="text-xs text-muted-foreground ml-auto">
                      {format(new Date(inc.ultima_vez), "dd MMM HH:mm", { locale: es })}
                    </span>
                  </div>
                  <p className="text-sm font-medium break-words">{inc.titulo}</p>
                  <p className="text-xs text-muted-foreground">
                    {inc.ocurrencias} veces · {inc.usuarios_afectados} usuarios · {inc.pantalla || "sin pantalla"}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </CardContent>

      <Dialog open={!!reporteTorneo} onOpenChange={(o) => !o && setReporteTorneo(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Reporte del torneo</DialogTitle>
            <DialogDescription>Resumen armado con la información registrada en el sistema.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void copiar(reporteTorneo || "")}>
                <ClipboardCopy className="h-4 w-4 mr-1" />
                Copiar
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => descargar(reporteTorneo || "", `reporte_torneo_${format(new Date(), "ddMMMyy")}.md`)}
              >
                <Download className="h-4 w-4 mr-1" />
                Descargar
              </Button>
            </div>
            <Textarea value={reporteTorneo || ""} readOnly rows={22} className="font-mono text-xs" />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!seleccion} onOpenChange={(o) => !o && setSeleccion(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="break-words pr-6">{seleccion?.titulo}</DialogTitle>
            <DialogDescription>
              {seleccion?.ocurrencias} ocurrencias · {seleccion?.usuarios_afectados} usuarios afectados
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void copiar(reporte)}>
                <ClipboardCopy className="h-4 w-4 mr-1" />
                Copiar reporte técnico
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => descargar(reporte, `incidente_${seleccion?.id.slice(0, 8)}.md`)}
              >
                <Download className="h-4 w-4 mr-1" />
                Descargar
              </Button>
            </div>

            <Textarea value={reporte} readOnly rows={16} className="font-mono text-xs" />

            <div className="space-y-2">
              <Textarea
                placeholder="Nota de seguimiento (opcional)"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                rows={2}
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={guardando} onClick={() => void cambiarEstado("EN_REVISION")}>
                  Marcar en revisión
                </Button>
                <Button size="sm" disabled={guardando} onClick={() => void cambiarEstado("RESUELTO")}>
                  Marcar resuelto
                </Button>
                <Button size="sm" variant="ghost" disabled={guardando} onClick={() => void cambiarEstado("IGNORADO")}>
                  Ignorar
                </Button>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider mb-2">Últimos eventos</h4>
              <div className="space-y-1 text-xs text-muted-foreground">
                {eventos.map((e) => (
                  <div key={e.id} className="border-b pb-1">
                    {format(new Date(e.created_at), "dd MMM HH:mm:ss", { locale: es })} · {e.app_version || "n/d"} ·{" "}
                    {e.plataforma || "n/d"} · {e.conexion || "n/d"}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export default AppMonitorPanel;
