import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { startVersionWatch } from "./lib/versionGate";
import {
  autoResetOnVersionChange,
  maybeHandleResetParam,
} from "./lib/appReset";

async function bootstrap() {
  // 1) Recurso de emergencia: ?resetApp=1 / ?sw=off / ?unlinkUser=1.
  if (maybeHandleResetParam()) return;

  // 2) Auto-reset si el bundle cambió desde la última visita (preserva sesión).
  if (await autoResetOnVersionChange()) return;

  // Esta publicación retira el actualizador anterior. La vigilancia contra
  // /index.html sigue activa y no borra sesión ni capturas pendientes.
  startVersionWatch();

  const root = document.getElementById("root");
  if (!root) return;
  createRoot(root).render(<App />);
}

void bootstrap();
