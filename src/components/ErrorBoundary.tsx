import { Component, ErrorInfo, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";
import { trackError } from "@/lib/telemetry";
import { forceReloadAndClearCaches } from "@/lib/appVersion";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  mensaje: string;
}

/** Captura pantallas que truenan, las reporta al panel y ofrece recuperación. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, mensaje: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, mensaje: error?.message || "Error inesperado" };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    trackError("pantalla_rota", error, {
      componentStack: info.componentStack?.slice(0, 2000) ?? null,
    });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-4">
          <AlertTriangle className="h-10 w-10 mx-auto text-destructive" />
          <h1 className="text-xl font-bold">Algo salió mal en esta pantalla</h1>
          <p className="text-sm text-muted-foreground">
            Ya avisamos al equipo de soporte con el detalle de la falla. Puedes recargar
            para continuar; tus capturas pendientes no se pierden.
          </p>
          <div className="flex gap-2 justify-center">
            <Button onClick={() => window.location.assign("/")}>Ir al inicio</Button>
            <Button variant="outline" onClick={() => void forceReloadAndClearCaches()}>
              Recargar app
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
