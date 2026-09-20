import { useUploadQueue } from "@/contexts/UploadQueueContext";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, CheckCircle2, AlertTriangle, CloudOff, X, RotateCcw, Upload } from "lucide-react";

export function UploadProgressBar() {
  const { jobs, cancelJob, retryJob, dismissJob } = useUploadQueue();

  if (jobs.length === 0) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2 pointer-events-none">
      {jobs.map(job => {
        const total = job.files.length;
        const faltanMb =
          job.bytesTotal && job.bytesSent !== undefined
            ? Math.max(0, (job.bytesTotal - job.bytesSent) / (1024 * 1024))
            : null;

        const label =
          job.status === "esperando"
            ? job.errorMessage || "Captura guardada, esperando señal..."
            : job.status === "registrando"
            ? "Registrando captura..."
            : job.status === "preparando"
            ? `Optimizando video ${job.currentIndex + 1} de ${total}... mantén la app abierta`
            : job.status === "subiendo"
            ? job.stalled
              ? `Reconectando... se reanudará desde el ${job.currentPercent}%`
              : job.notStarted
              ? "El video está tardando en comenzar. Mantén la app abierta; el envío continúa."
              : `Captura ya registrada · enviando video ${job.currentIndex + 1} de ${total} · ${job.currentPercent}%${
                  faltanMb !== null ? ` · faltan ${faltanMb.toFixed(0)} MB` : ""
                }`
            : job.status === "completado"
            ? "Captura enviada"
            : job.status === "cancelado"
            ? "Envío cancelado"
            : job.errorMessage || "No se pudo enviar la captura";

        const isActive = ["registrando", "preparando", "subiendo"].includes(job.status);

        return (
          <Card
            key={job.id}
            className="pointer-events-auto mx-auto max-w-xl p-3 shadow-lg border-primary/20"
          >
            <div className="flex items-center gap-3">
              {isActive ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
              ) : job.status === "completado" ? (
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
              ) : job.status === "esperando" ? (
                <CloudOff className="h-4 w-4 text-amber-500 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
              )}

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{label}</p>
                {isActive && job.currentFileName && (
                  <p className="text-xs text-muted-foreground truncate">
                    {job.currentFileName}
                    {job.currentFileSize
                      ? ` · ${(job.currentFileSize / (1024 * 1024)).toFixed(0)} MB`
                      : ""}
                  </p>
                )}
                {isActive && (
                  <Progress
                    value={job.status === "preparando" ? job.currentPercent : job.totalPercent}
                    className="h-1.5 mt-2"
                  />
                )}
              </div>

              {(job.status === "error" || job.status === "esperando") && (
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="outline" onClick={() => retryJob(job.id)}>
                    <RotateCcw className="h-3.5 w-3.5 mr-1" />
                    Reintentar
                  </Button>
                  {job.notStarted && job.capturaId && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => window.location.assign(`/mi-equipo?reenviar=${job.capturaId}`)}
                    >
                      <Upload className="h-3.5 w-3.5 mr-1" />
                      Elegir otra vez
                    </Button>
                  )}
                </div>
              )}

              {isActive ? (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 shrink-0"
                  onClick={() => cancelJob(job.id)}
                  aria-label="Cancelar envío"
                >
                  <X className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 shrink-0"
                  onClick={() => dismissJob(job.id)}
                  aria-label="Cerrar"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
