/**
 * Telemetría de la app: reporta errores, subidas de video y estado del cliente
 * al backend para el panel de rendimiento e incidentes.
 *
 * Reglas:
 * - Nunca bloquea ni interrumpe al usuario: cualquier fallo se ignora.
 * - Funciona sin señal: los eventos quedan en una cola local y se envían luego.
 * - Límite por sesión para no inundar la base con un error en bucle.
 */

import { supabase } from "@/integrations/supabase/client";
import { APP_VERSION } from "@/lib/appVersion";

export type Nivel = "info" | "warn" | "error" | "critico";
export type Area = "tecnico" | "dinero" | "inscripcion" | "captura" | "jueceo";

interface EventoPendiente {
  tipo: string;
  nivel: Nivel;
  area: Area;
  pantalla: string | null;
  mensaje: string | null;
  detalle: Record<string, unknown>;
  duracion_ms: number | null;
  equipo_id: string | null;
  ocurrido_en: string;
}

const COLA_KEY = "app_telemetria_cola_v1";
const SESION_KEY = "app_telemetria_sesion_v1";
const MAX_EVENTOS_SESION = 120;
const MAX_COLA = 200;
const FLUSH_MS = 8000;

let enviados = 0;
let flushTimer: number | undefined;
let enviando = false;
let equipoActual: string | null = null;

function sesionId(): string {
  try {
    let id = sessionStorage.getItem(SESION_KEY);
    if (!id) {
      id = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(SESION_KEY, id);
    }
    return id;
  } catch {
    return "s_anon";
  }
}

function plataforma(): string {
  const ua = navigator.userAgent || "";
  if (/android/i.test(ua)) return "Android";
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/windows/i.test(ua)) return "Windows";
  if (/mac os/i.test(ua)) return "macOS";
  return "Otro";
}

function conexion(): string {
  const c = (navigator as unknown as { connection?: { effectiveType?: string } }).connection;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  return c?.effectiveType || "desconocida";
}

function leerCola(): EventoPendiente[] {
  try {
    const raw = localStorage.getItem(COLA_KEY);
    return raw ? (JSON.parse(raw) as EventoPendiente[]) : [];
  } catch {
    return [];
  }
}

function guardarCola(cola: EventoPendiente[]) {
  try {
    localStorage.setItem(COLA_KEY, JSON.stringify(cola.slice(-MAX_COLA)));
  } catch {
    /* ignore */
  }
}

/** Asocia los eventos siguientes con el equipo del usuario. */
export function setTelemetryEquipo(equipoId: string | null) {
  equipoActual = equipoId;
}

function programarFlush() {
  if (flushTimer) return;
  flushTimer = window.setTimeout(() => {
    flushTimer = undefined;
    void flushTelemetry();
  }, FLUSH_MS);
}

export async function flushTelemetry(): Promise<void> {
  if (enviando) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  const cola = leerCola();
  if (cola.length === 0) return;

  enviando = true;
  const lote = cola.slice(0, 20);
  const restantes = cola.slice(lote.length);
  guardarCola(restantes);

  const fallidos: EventoPendiente[] = [];
  for (const ev of lote) {
    try {
      const { error } = await supabase.rpc("registrar_evento_app", {
        _tipo: ev.tipo,
        _nivel: ev.nivel,
        _pantalla: ev.pantalla,
        _mensaje: ev.mensaje,
        _detalle: ev.detalle as never,
        _app_version: APP_VERSION,
        _user_agent: navigator.userAgent?.slice(0, 400) ?? null,
        _plataforma: plataforma(),
        _conexion: conexion(),
        _duracion_ms: ev.duracion_ms,
        _sesion_id: sesionId(),
        _equipo_id: ev.equipo_id,
        _ocurrido_en: ev.ocurrido_en,
        _area: ev.area ?? "tecnico",
      } as never);
      if (error) fallidos.push(ev);
    } catch {
      fallidos.push(ev);
    }
  }

  if (fallidos.length > 0) {
    guardarCola([...fallidos, ...leerCola()]);
    programarFlush();
  } else if (leerCola().length > 0) {
    programarFlush();
  }
  enviando = false;
}

/** Registra un evento de telemetría. Nunca lanza. */
export function trackEvent(
  tipo: string,
  opciones: {
    nivel?: Nivel;
    area?: Area;
    mensaje?: string | null;
    detalle?: Record<string, unknown>;
    duracionMs?: number | null;
    pantalla?: string | null;
  } = {},
): void {
  try {
    if (enviados >= MAX_EVENTOS_SESION) return;
    enviados++;

    const evento: EventoPendiente = {
      tipo,
      nivel: opciones.nivel ?? "info",
      area: opciones.area ?? "tecnico",
      pantalla: opciones.pantalla ?? (typeof window !== "undefined" ? window.location.pathname : null),
      mensaje: (opciones.mensaje ?? null)?.slice(0, 500) ?? null,
      detalle: opciones.detalle ?? {},
      duracion_ms: opciones.duracionMs ?? null,
      equipo_id: equipoActual,
      ocurrido_en: new Date().toISOString(),
    };

    guardarCola([...leerCola(), evento]);
    if (evento.nivel === "error" || evento.nivel === "critico") {
      void flushTelemetry();
    } else {
      programarFlush();
    }
  } catch {
    /* la telemetría jamás debe romper la app */
  }
}

/** Registra un error con su detalle técnico. */
export function trackError(
  tipo: string,
  error: unknown,
  detalleExtra: Record<string, unknown> = {},
  area: Area = "tecnico",
): void {
  const err = error as { message?: string; name?: string; stack?: string; code?: string; status?: number; details?: string; hint?: string };
  trackEvent(tipo, {
    nivel: "error",
    area,
    mensaje: err?.message || String(error ?? "Error desconocido"),
    detalle: {
      nombre: err?.name ?? null,
      codigo: err?.code ?? null,
      status: err?.status ?? null,
      detalles: err?.details ?? null,
      hint: err?.hint ?? null,
      stack: err?.stack ? String(err.stack).slice(0, 2000) : null,
      ...detalleExtra,
    },
  });
}

let instalado = false;

/** Engancha los errores globales del navegador y el ciclo de envío. */
export function startTelemetry(): void {
  if (instalado || typeof window === "undefined") return;
  instalado = true;

  window.addEventListener("error", (e) => {
    trackError("js_error", e.error ?? { message: e.message }, {
      archivo: e.filename ?? null,
      linea: e.lineno ?? null,
    });
  });

  let avisoAlmacenamiento = false;
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason as { name?: string; message?: string } | undefined;
    const sinAlmacenamiento =
      r?.name === "OfflineStorageUnavailable" ||
      /find variable: indexedDB|indexedDB is not defined/i.test(r?.message || "");
    if (sinAlmacenamiento) {
      e.preventDefault();
      if (!avisoAlmacenamiento) {
        avisoAlmacenamiento = true;
        trackEvent("almacenamiento_no_disponible", { nivel: "info" });
      }
      return;
    }
    trackError("promesa_no_manejada", e.reason);
  });

  window.addEventListener("online", () => {
    trackEvent("conexion_recuperada");
    void flushTelemetry();
  });

  window.addEventListener("offline", () => trackEvent("conexion_perdida", { nivel: "warn" }));

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushTelemetry();
  });

  // Arranque de sesión: sirve para medir versiones activas y sesiones sin error.
  trackEvent("sesion_inicio", {
    detalle: {
      pantalla_ancho: window.innerWidth,
      pantalla_alto: window.innerHeight,
      standalone: window.matchMedia?.("(display-mode: standalone)").matches ?? false,
    },
  });

  const carga = Math.round(performance.now());
  trackEvent("carga_inicial", { duracionMs: carga });

  setInterval(() => void flushTelemetry(), 30000);
  void flushTelemetry();
}

/** Mide cuánto tarda en quedar lista una pantalla. */
export function trackTiming(
  nombrePantalla: string,
  ms: number,
  detalle: Record<string, unknown> = {},
): void {
  trackEvent("pantalla_carga", {
    duracionMs: Math.round(ms),
    detalle: { pantalla_nombre: nombrePantalla, ...detalle },
  });
}

interface InvokeResultado<T> {
  data: T | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error: any;
}

/**
 * Envuelve una llamada a una función del servidor y registra
 * su duración, su resultado y el detalle técnico si falla.
 */
export async function trackInvoke<T>(
  nombre: string,
  ejecutar: () => Promise<InvokeResultado<T>>,
  opciones: { area?: Area; detalle?: Record<string, unknown> } = {},
): Promise<InvokeResultado<T>> {
  const area = opciones.area ?? "tecnico";
  const inicio = performance.now();
  try {
    const res = await ejecutar();
    const ms = Math.round(performance.now() - inicio);
    if (res?.error) {
      let cuerpo: string | null = null;
      let status: number | null = null;
      try {
        const ctx = (res.error as { context?: Response }).context;
        status = ctx?.status ?? null;
        if (ctx && typeof ctx.text === "function") cuerpo = (await ctx.clone().text()).slice(0, 800);
      } catch {
        /* ignore */
      }
      trackError(
        "api_error",
        res.error,
        { funcion: nombre, http_status: status, respuesta: cuerpo, duracion_ms: ms, ...opciones.detalle },
        area,
      );
    } else {
      trackEvent("api_ok", {
        area,
        duracionMs: ms,
        nivel: ms > 3000 ? "warn" : "info",
        detalle: { funcion: nombre, ...opciones.detalle },
      });
    }
    return res;
  } catch (e) {
    const ms = Math.round(performance.now() - inicio);
    trackError("api_error", e, { funcion: nombre, duracion_ms: ms, ...opciones.detalle }, area);
    throw e;
  }
}

/**
 * Envuelve una consulta a la base y registra solo lo relevante:
 * consultas lentas (más de 3 s) o con error.
 */
export async function trackQuery<T extends { error?: unknown }>(
  nombre: string,
  ejecutar: () => Promise<T>,
  opciones: { area?: Area; detalle?: Record<string, unknown> } = {},
): Promise<T> {
  const area = opciones.area ?? "tecnico";
  const inicio = performance.now();
  try {
    const res = await ejecutar();
    const ms = Math.round(performance.now() - inicio);
    if (res?.error) {
      trackError("consulta_error", res.error, { consulta: nombre, duracion_ms: ms, ...opciones.detalle }, area);
    } else if (ms > 3000) {
      trackEvent("consulta_lenta", {
        area,
        nivel: "warn",
        duracionMs: ms,
        detalle: { consulta: nombre, ...opciones.detalle },
      });
    }
    return res;
  } catch (e) {
    const ms = Math.round(performance.now() - inicio);
    trackError("consulta_error", e, { consulta: nombre, duracion_ms: ms, ...opciones.detalle }, area);
    throw e;
  }
}
