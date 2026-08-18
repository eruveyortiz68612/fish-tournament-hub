/**
 * Decide si es seguro recargar la app automáticamente cuando llega una nueva
 * versión del service worker, sin perder trabajo del usuario.
 *
 * Reglas (TODAS deben cumplirse):
 *  1. La ruta actual NO está en CRITICAL_ROUTES.
 *  2. La pestaña está oculta, o el usuario lleva >= INACTIVITY_MS sin
 *     interactuar (mouse, teclado, touch).
 *
 * El tracking de inactividad se maneja con un módulo singleton: registra los
 * listeners una sola vez y expone `getLastActivityTs()`.
 */

const INACTIVITY_MS = 30_000;

// Patrones de ruta donde NO queremos auto-recarga aunque haya versión nueva.
// Coincide por prefijo de pathname.
const CRITICAL_ROUTES: string[] = [
  "/inscripcion",
  "/registrar-captura",
  "/mi-equipo",
  "/jueceo",
  "/auth",
  "/reset-password",
  "/upgrade-success",
  "/inscripcion-success",
  "/inscripcion-pendiente",
  "/verificar-inscripcion",
];

// Query params que indican un flujo de pago/checkout en curso.
const CRITICAL_QUERY_PARAMS = ["session_id", "checkout", "payment_intent"];

let lastActivityTs = Date.now();
let listenersInstalled = false;

function markActivity() {
  lastActivityTs = Date.now();
}

function installActivityListenersOnce() {
  if (listenersInstalled || typeof window === "undefined") return;
  listenersInstalled = true;

  const opts: AddEventListenerOptions = { passive: true, capture: true };
  window.addEventListener("mousemove", markActivity, opts);
  window.addEventListener("mousedown", markActivity, opts);
  window.addEventListener("keydown", markActivity, opts);
  window.addEventListener("touchstart", markActivity, opts);
  window.addEventListener("scroll", markActivity, opts);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") markActivity();
  });
}

export function startActivityTracking() {
  installActivityListenersOnce();
}

export function getMsSinceLastActivity(): number {
  return Date.now() - lastActivityTs;
}

export function isOnCriticalRoute(): boolean {
  if (typeof window === "undefined") return false;
  const path = window.location.pathname;
  if (CRITICAL_ROUTES.some((r) => path === r || path.startsWith(r + "/"))) {
    return true;
  }
  const search = window.location.search;
  if (search) {
    const params = new URLSearchParams(search);
    if (CRITICAL_QUERY_PARAMS.some((k) => params.has(k))) return true;
  }
  return false;
}

/**
 * ¿Es seguro recargar ahora mismo de forma silenciosa?
 */
export function shouldAutoReload(): boolean {
  if (typeof document === "undefined") return false;

  // En rutas críticas (inscripción, captura, pago...) NUNCA recargamos solos,
  // ni siquiera con la pestaña oculta: el formulario en curso se perdería.
  if (isOnCriticalRoute()) return false;

  // Si la pestaña está oculta, recargar es totalmente seguro: el usuario
  // ni siquiera la está viendo.
  if (document.visibilityState === "hidden") return true;

  // Solo si lleva suficiente tiempo inactivo.
  return getMsSinceLastActivity() >= INACTIVITY_MS;
}
