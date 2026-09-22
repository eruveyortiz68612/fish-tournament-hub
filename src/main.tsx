import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { startVersionWatch } from "./lib/versionGate";
import { startTelemetry } from "./lib/telemetry";
import {
  autoResetOnVersionChange,
  maybeHandleResetParam,
} from "./lib/appReset";

function isPreviewOrDevelopment(): boolean {
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const hostname = window.location.hostname;
  return (
    !import.meta.env.PROD ||
    inIframe ||
    hostname.startsWith("id-preview--") ||
    hostname.startsWith("preview--") ||
    hostname === "lovableproject.com" ||
    hostname.endsWith(".lovableproject.com") ||
    hostname === "lovableproject-dev.com" ||
    hostname.endsWith(".lovableproject-dev.com") ||
    hostname === "beta.lovable.dev" ||
    hostname.endsWith(".beta.lovable.dev")
  );
}

async function installRecoveryWorker(): Promise<void> {
  if (!("serviceWorker" in navigator) || isPreviewOrDevelopment()) return;
  try {
    // Esta publicación usa /sw.js una sola vez para reemplazar y retirar el
    // app-shell viejo. El propio worker se desregistra al terminar.
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  } catch {
    // La vigilancia de versión por red permanece como respaldo.
  }
}

async function bootstrap() {
  // 1) Recurso de emergencia: ?resetApp=1 / ?sw=off / ?unlinkUser=1.
  if (maybeHandleResetParam()) return;

  // 2) Auto-reset si el bundle cambió desde la última visita (preserva sesión).
  if (await autoResetOnVersionChange()) return;

  // Esta publicación retira el actualizador anterior. La vigilancia contra
  // /index.html sigue activa y no borra sesión ni capturas pendientes.
  startVersionWatch();
  startTelemetry();
  window.addEventListener("load", () => void installRecoveryWorker(), { once: true });

  const root = document.getElementById("root");
  if (!root) return;
  createRoot(root).render(<App />);
}

void bootstrap();
