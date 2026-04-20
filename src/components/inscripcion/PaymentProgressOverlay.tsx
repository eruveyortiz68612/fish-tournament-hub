import { Loader2 } from "lucide-react";

interface PaymentProgressOverlayProps {
  open: boolean;
  step: "uploading" | "creating" | "linking" | "opening" | "waiting" | "blocked";
  fallbackUrl?: string | null;
}

const STEP_MESSAGES: Record<PaymentProgressOverlayProps["step"], { title: string; sub: string }> = {
  uploading: {
    title: "Subiendo documentos…",
    sub: "Estamos cargando tu permiso y comprobante.",
  },
  creating: {
    title: "Creando tu inscripción…",
    sub: "Registrando tu equipo y participantes.",
  },
  linking: {
    title: "Generando link de pago…",
    sub: "Preparando la sesión segura con Stripe.",
  },
  opening: {
    title: "Abriendo Stripe…",
    sub: "Tu navegador abrirá una nueva pestaña con la página de pago.",
  },
  waiting: {
    title: "Esperando que completes el pago",
    sub: "No cierres esta pestaña. Te redirigiremos cuando termines.",
  },
  blocked: {
    title: "Tu navegador bloqueó la ventana de pago",
    sub: "Usa el botón de abajo para abrir la página de pago manualmente.",
  },
};

export function PaymentProgressOverlay({ open, step, fallbackUrl }: PaymentProgressOverlayProps) {
  if (!open) return null;
  const { title, sub } = STEP_MESSAGES[step];

  return (
    <div className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-card border border-border rounded-xl shadow-2xl p-8 text-center space-y-6">
        {step !== "blocked" && (
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
        )}
        <div className="space-y-2">
          <h2 className="text-xl font-bold">{title}</h2>
          <p className="text-sm text-muted-foreground">{sub}</p>
        </div>

        {step === "blocked" && fallbackUrl && (
          <a
            href={fallbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center w-full px-6 py-3 rounded-md bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
          >
            Abrir página de pago
          </a>
        )}

        <div className="flex justify-center gap-1.5">
          {(["uploading", "creating", "linking", "opening"] as const).map((s) => {
            const order = ["uploading", "creating", "linking", "opening"];
            const currentIdx = order.indexOf(step);
            const idx = order.indexOf(s);
            const active = idx <= currentIdx;
            return (
              <div
                key={s}
                className={`h-1.5 w-8 rounded-full transition-colors ${
                  active ? "bg-primary" : "bg-muted"
                }`}
              />
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">
          No cierres esta ventana hasta que termine el proceso.
        </p>
      </div>
    </div>
  );
}
