import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Clear stale service workers and caches in preview/dev environments
if ("serviceWorker" in navigator) {
  const isPreviewOrDev =
    location.hostname.includes("preview") ||
    location.hostname === "localhost" ||
    location.port === "8080";

  if (isPreviewOrDev) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((reg) => reg.unregister());
    });
    caches.keys().then((names) => {
      names.forEach((name) => caches.delete(name));
    });
  }
}

createRoot(document.getElementById("root")!).render(<App />);
