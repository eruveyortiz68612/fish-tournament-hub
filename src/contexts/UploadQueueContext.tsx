import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { uploadResumable } from "@/lib/uploadCaptura";
import { compressVideo, shouldCompress } from "@/lib/videoCompress";

export interface CapturaPayload {
  equipo_id: string;
  torneo_id: string;
  especie: string;
  tag: boolean;
  tipo: "PESAJE" | "LIBERACION";
  participante_id: string | null;
}

export interface QueuedFile {
  file: File;
  type: "image" | "video";
  originalDate: Date | null;
}

type JobStatus = "preparando" | "subiendo" | "guardando" | "completado" | "error" | "cancelado";

export interface UploadJob {
  id: string;
  userId: string;
  payload: CapturaPayload;
  files: QueuedFile[];
  status: JobStatus;
  currentIndex: number;
  currentPercent: number;
  totalPercent: number;
  currentFileName?: string;
  currentFileSize?: number;
  stalled?: boolean;
  errorMessage?: string;
}

interface UploadQueueValue {
  jobs: UploadJob[];
  enqueueCaptura: (userId: string, payload: CapturaPayload, files: QueuedFile[]) => string;
  cancelJob: (id: string) => void;
  retryJob: (id: string) => void;
  dismissJob: (id: string) => void;
}

const UploadQueueContext = createContext<UploadQueueValue | null>(null);

export function useUploadQueue() {
  const ctx = useContext(UploadQueueContext);
  if (!ctx) throw new Error("useUploadQueue debe usarse dentro de UploadQueueProvider");
  return ctx;
}

export function UploadQueueProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const abortRefs = useRef<Record<string, () => void>>({});
  const cancelledRef = useRef<Record<string, boolean>>({});

  const update = useCallback((id: string, patch: Partial<UploadJob>) => {
    setJobs(prev => prev.map(j => (j.id === id ? { ...j, ...patch } : j)));
  }, []);

  const runJob = useCallback(
    async (job: UploadJob) => {
      const { id, userId, payload, files } = job;
      const uploaded: Array<{ fileName: string; qf: QueuedFile; size: number }> = [];
      const failed: QueuedFile[] = [];
      const baseTs = Date.now();
      const totalFiles = files.length;

      try {
        for (let i = 0; i < files.length; i++) {
          if (cancelledRef.current[id]) return;
          const qf = files[i];
          let file = qf.file;

          // 1) Comprimir videos pesados en el dispositivo
          if (shouldCompress(file)) {
            update(id, {
              status: "preparando",
              currentIndex: i,
              currentPercent: 0,
              stalled: false,
              currentFileName: qf.file.name,
              currentFileSize: qf.file.size,
            });
            file = await compressVideo(file, percent => {
              update(id, { currentPercent: percent });
            });
          }
          if (cancelledRef.current[id]) return;

          // 2) Subida reanudable con avance real
          const ext = (file.name.split(".").pop() || "bin").toLowerCase();
          const fileName = `${userId}/${baseTs}_${i}.${ext}`;
          update(id, {
            status: "subiendo",
            currentIndex: i,
            currentPercent: 0,
            stalled: false,
            currentFileName: qf.file.name,
            currentFileSize: file.size,
          });

          let ok = false;
          const maxAttempts = 3;
          for (let attempt = 1; attempt <= maxAttempts && !ok; attempt++) {
            try {
              const handle = uploadResumable(fileName, file, {
                onProgress: percent => {
                  update(id, {
                    currentPercent: percent,
                    stalled: false,
                    totalPercent: Math.round(((i + percent / 100) / totalFiles) * 100),
                  });
                },
                onStalled: () => update(id, { stalled: true }),
              });
              abortRefs.current[id] = handle.abort;
              await handle.promise;
              ok = true;
            } catch (err) {
              if (cancelledRef.current[id]) return;
              console.warn(`Fallo subiendo ${file.name} (intento ${attempt})`, err);
              if (attempt < maxAttempts) await new Promise(r => setTimeout(r, 1500 * attempt));
            }
          }
          update(id, { stalled: false });

          if (ok) {
            uploaded.push({ fileName, qf, size: file.size });
          } else {
            failed.push(qf);
          }
          update(id, { totalPercent: Math.round(((i + 1) / totalFiles) * 100) });
        }

        if (cancelledRef.current[id]) return;

        if (uploaded.length === 0) {
          const sinConexion = typeof navigator !== "undefined" && navigator.onLine === false;
          const mensaje = sinConexion
            ? "Se perdió la conexión, toca Reintentar"
            : "No se pudo enviar el video. Toca Reintentar.";
          update(id, { status: "error", stalled: false, errorMessage: mensaje });
          toast.error(mensaje, {
            description: "La captura no fue registrada. Puedes reintentar desde la barra de envío.",
            duration: 8000,
          });
          return;
        }

        update(id, { status: "guardando" });

        const horaCaptura =
          uploaded
            .map(u => u.qf.originalDate)
            .filter((d): d is Date => !!d)
            .sort((a, b) => a.getTime() - b.getTime())[0] ?? new Date();

        const { data: captura, error: capturaError } = await supabase
          .from("capturas")
          .insert({
            equipo_id: payload.equipo_id,
            torneo_id: payload.torneo_id,
            especie: payload.especie,
            peso_lb: null,
            tag: payload.tag,
            tipo: payload.tipo,
            longitud_in: null,
            estado: "REPORTADO",
            media_url: null,
            participante_id: payload.participante_id,
            hora_captura: horaCaptura.toISOString(),
          } as any)
          .select()
          .single();

        if (capturaError) {
          await Promise.all(
            uploaded.map(u =>
              supabase.storage.from("capturas").remove([u.fileName]).catch(() => null)
            )
          );
          throw capturaError;
        }

        for (const u of uploaded) {
          const { error: insertError } = await supabase.from("captura_media").insert({
            captura_id: captura.id,
            media_url: u.fileName,
            media_type: u.qf.type,
            original_filename: u.qf.file.name,
            file_size_bytes: u.size,
            original_date: u.qf.originalDate?.toISOString() || null,
          });
          if (insertError) console.error("Error registrando archivo:", insertError);
        }

        update(id, { status: "completado", totalPercent: 100 });

        if (failed.length > 0) {
          toast.warning(`${uploaded.length} de ${totalFiles} archivos subidos`, {
            description: `Captura registrada. No se pudieron subir: ${failed
              .map(f => f.file.name)
              .join(", ")}`,
            duration: 10000,
          });
        } else {
          toast.success("¡Captura registrada exitosamente! Está pendiente de validación.");
        }

        setTimeout(() => {
          setJobs(prev => prev.filter(j => j.id !== id));
        }, 6000);
      } catch (error: any) {
        console.error("Error al registrar captura:", error);
        update(id, {
          status: "error",
          errorMessage: error?.message || "Error al registrar la captura",
        });
        toast.error(error?.message || "Error al registrar la captura");
      } finally {
        delete abortRefs.current[id];
      }
    },
    [update]
  );

  const enqueueCaptura = useCallback(
    (userId: string, payload: CapturaPayload, files: QueuedFile[]) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const job: UploadJob = {
        id,
        userId,
        payload,
        files,
        status: "preparando",
        currentIndex: 0,
        currentPercent: 0,
        totalPercent: 0,
      };
      setJobs(prev => [...prev, job]);
      cancelledRef.current[id] = false;
      void runJob(job);
      return id;
    },
    [runJob]
  );

  const cancelJob = useCallback((id: string) => {
    cancelledRef.current[id] = true;
    abortRefs.current[id]?.();
    update(id, { status: "cancelado" });
    setTimeout(() => setJobs(prev => prev.filter(j => j.id !== id)), 3000);
  }, [update]);

  const retryJob = useCallback(
    (id: string) => {
      setJobs(prev => {
        const job = prev.find(j => j.id === id);
        if (job) {
          cancelledRef.current[id] = false;
          void runJob({ ...job, status: "preparando", currentPercent: 0, totalPercent: 0 });
        }
        return prev.map(j =>
          j.id === id
            ? { ...j, status: "preparando", currentPercent: 0, totalPercent: 0, errorMessage: undefined }
            : j
        );
      });
    },
    [runJob]
  );

  const dismissJob = useCallback((id: string) => {
    setJobs(prev => prev.filter(j => j.id !== id));
  }, []);

  // Advertir antes de cerrar o recargar si hay un envío en curso
  const hayEnvioActivo = jobs.some(j =>
    ["preparando", "subiendo", "guardando"].includes(j.status)
  );

  useEffect(() => {
    if (!hayEnvioActivo) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hayEnvioActivo]);


  return (
    <UploadQueueContext.Provider
      value={{ jobs, enqueueCaptura, cancelJob, retryJob, dismissJob }}
    >
      {children}
    </UploadQueueContext.Provider>
  );
}
