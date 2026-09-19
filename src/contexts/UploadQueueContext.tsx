import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { uploadResumable } from "@/lib/uploadCaptura";
import { compressVideo, shouldCompress } from "@/lib/videoCompress";
import { offlineDB, PersistedUploadJob } from "@/lib/offlineDB";

export interface CapturaPayload {
  equipo_id: string;
  torneo_id: string;
  especie: string;
  tag: boolean;
  tipo: "PESAJE" | "LIBERACION";
  participante_id: string | null;
  /** Hora real de la captura (EXIF del archivo o reloj del teléfono). */
  hora_captura: string;
}

export interface QueuedFile {
  file: File;
  type: "image" | "video";
  originalDate: Date | null;
}

type JobStatus =
  | "esperando"
  | "preparando"
  | "subiendo"
  | "guardando"
  | "completado"
  | "error"
  | "cancelado";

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

const RETRY_INTERVAL_MS = 45_000;

export function useUploadQueue() {
  const ctx = useContext(UploadQueueContext);
  if (!ctx) throw new Error("useUploadQueue debe usarse dentro de UploadQueueProvider");
  return ctx;
}

function toQueuedFiles(job: PersistedUploadJob): QueuedFile[] {
  return job.files.map(f => ({
    file:
      f.blob instanceof File
        ? f.blob
        : new File([f.blob], f.name, { type: (f.blob as Blob).type || "application/octet-stream" }),
    type: f.type,
    originalDate: f.originalDate ? new Date(f.originalDate) : null,
  }));
}

export function UploadQueueProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const abortRefs = useRef<Record<string, () => void>>({});
  const cancelledRef = useRef<Record<string, boolean>>({});
  const runningRef = useRef<Record<string, boolean>>({});
  const persistedRef = useRef<Record<string, PersistedUploadJob>>({});
  const runJobRef = useRef<(job: UploadJob) => Promise<void>>();

  const update = useCallback((id: string, patch: Partial<UploadJob>) => {
    setJobs(prev => prev.map(j => (j.id === id ? { ...j, ...patch } : j)));
  }, []);

  /** Guarda el avance del envío en el teléfono para poder retomarlo. */
  const persist = useCallback(async (id: string, patch: Partial<PersistedUploadJob>) => {
    const current = persistedRef.current[id];
    if (!current) return;
    const next = { ...current, ...patch };
    persistedRef.current[id] = next;
    try {
      await offlineDB.saveUploadJob(next);
    } catch (e) {
      console.warn("No se pudo guardar el envío pendiente:", e);
    }
  }, []);

  const removePersisted = useCallback(async (id: string) => {
    delete persistedRef.current[id];
    try {
      await offlineDB.deleteUploadJob(id);
    } catch {
      /* noop */
    }
  }, []);

  const runJob = useCallback(
    async (job: UploadJob) => {
      const { id, userId, payload, files } = job;
      if (runningRef.current[id]) return;
      runningRef.current[id] = true;

      const persisted = persistedRef.current[id];
      const uploaded: Array<{
        fileName: string;
        originalName: string;
        type: "image" | "video";
        size: number;
        originalDate: string | null;
      }> = persisted?.uploaded ? [...persisted.uploaded] : [];
      const alreadyUploaded = new Set(uploaded.map(u => u.originalName));
      const failed: QueuedFile[] = [];
      const baseTs = persisted ? new Date(persisted.created_at).getTime() : Date.now();
      const totalFiles = files.length;

      try {
        // Sin señal: se queda en espera y se reintenta solo.
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          update(id, {
            status: "esperando",
            stalled: false,
            errorMessage: "Sin señal. Tu captura está guardada y se enviará sola.",
          });
          return;
        }

        for (let i = 0; i < files.length; i++) {
          if (cancelledRef.current[id]) return;
          const qf = files[i];
          if (alreadyUploaded.has(qf.file.name)) {
            update(id, { totalPercent: Math.round(((i + 1) / totalFiles) * 100) });
            continue;
          }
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
            uploaded.push({
              fileName,
              originalName: qf.file.name,
              type: qf.type,
              size: file.size,
              originalDate: qf.originalDate ? qf.originalDate.toISOString() : null,
            });
            alreadyUploaded.add(qf.file.name);
            // Guardar avance: si se cierra la app, no se resube este archivo.
            await persist(id, { uploaded });
          } else {
            failed.push(qf);
          }
          update(id, { totalPercent: Math.round(((i + 1) / totalFiles) * 100) });
        }

        if (cancelledRef.current[id]) return;

        if (uploaded.length === 0) {
          const sinConexion = typeof navigator !== "undefined" && navigator.onLine === false;
          update(id, {
            status: "esperando",
            stalled: false,
            errorMessage: sinConexion
              ? "Sin señal. Tu captura está guardada y se enviará sola."
              : "Señal débil. Tu captura está guardada y se seguirá intentando sola.",
          });
          await persist(id, { attempts: (persistedRef.current[id]?.attempts || 0) + 1 });
          return;
        }

        update(id, { status: "guardando" });

        const horaCaptura =
          payload.hora_captura ||
          uploaded
            .map(u => u.originalDate)
            .filter((d): d is string => !!d)
            .sort()[0] ||
          new Date().toISOString();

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
            hora_captura: horaCaptura,
          } as any)
          .select()
          .single();

        if (capturaError) {
          // Error de red al guardar: se conserva todo y se reintenta solo.
          const esRed = /network|fetch|timeout|Failed to fetch/i.test(capturaError.message || "");
          if (esRed) {
            update(id, {
              status: "esperando",
              errorMessage: "Sin señal al guardar. Se completará solo cuando haya internet.",
            });
            return;
          }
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
            media_type: u.type,
            original_filename: u.originalName,
            file_size_bytes: u.size,
            original_date: u.originalDate,
          });
          if (insertError) console.error("Error registrando archivo:", insertError);
        }

        await removePersisted(id);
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
        runningRef.current[id] = false;
      }
    },
    [update, persist, removePersisted]
  );

  runJobRef.current = runJob;

  const enqueueCaptura = useCallback(
    (userId: string, payload: CapturaPayload, files: QueuedFile[]) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const job: UploadJob = {
        id,
        userId,
        payload,
        files,
        status: "esperando",
        currentIndex: 0,
        currentPercent: 0,
        totalPercent: 0,
      };
      const persisted: PersistedUploadJob = {
        id,
        userId,
        payload,
        files: files.map(f => ({
          blob: f.file,
          name: f.file.name,
          type: f.type,
          originalDate: f.originalDate ? f.originalDate.toISOString() : null,
        })),
        uploaded: [],
        created_at: new Date().toISOString(),
        attempts: 0,
      };
      persistedRef.current[id] = persisted;
      setJobs(prev => [...prev, job]);
      cancelledRef.current[id] = false;

      // Primero se guarda en el teléfono; luego se intenta enviar.
      void offlineDB
        .saveUploadJob(persisted)
        .catch(e => console.warn("No se pudo guardar el envío pendiente:", e))
        .finally(() => {
          void runJob(job);
        });

      return id;
    },
    [runJob]
  );

  const cancelJob = useCallback(
    (id: string) => {
      cancelledRef.current[id] = true;
      abortRefs.current[id]?.();
      runningRef.current[id] = false;
      void removePersisted(id);
      update(id, { status: "cancelado" });
      setTimeout(() => setJobs(prev => prev.filter(j => j.id !== id)), 3000);
    },
    [update, removePersisted]
  );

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

  const dismissJob = useCallback(
    (id: string) => {
      void removePersisted(id);
      setJobs(prev => prev.filter(j => j.id !== id));
    },
    [removePersisted]
  );

  // Rehidratar envíos pendientes al abrir la app
  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        await offlineDB.init();
        const pendientes = await offlineDB.getUploadJobs();
        if (cancelado || pendientes.length === 0) return;

        const rehidratados: UploadJob[] = pendientes
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .map(p => {
            persistedRef.current[p.id] = p;
            cancelledRef.current[p.id] = false;
            return {
              id: p.id,
              userId: p.userId,
              payload: p.payload,
              files: toQueuedFiles(p),
              status: "esperando" as JobStatus,
              currentIndex: 0,
              currentPercent: 0,
              totalPercent: 0,
              errorMessage: "Envío pendiente, se reanudará en cuanto haya señal.",
            };
          });

        setJobs(prev => {
          const existentes = new Set(prev.map(j => j.id));
          return [...prev, ...rehidratados.filter(j => !existentes.has(j.id))];
        });

        toast.info(
          rehidratados.length === 1
            ? "Tienes 1 captura pendiente de enviar"
            : `Tienes ${rehidratados.length} capturas pendientes de enviar`,
          { description: "Se enviarán automáticamente en cuanto haya señal." }
        );
      } catch (e) {
        console.warn("No se pudieron recuperar los envíos pendientes:", e);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, []);

  // Reintentar en cuanto vuelva la señal (evento del sistema, al volver a la app y por reloj)
  useEffect(() => {
    const procesarPendientes = () => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      setJobs(prev => {
        prev.forEach(j => {
          if (
            (j.status === "esperando" || j.status === "error") &&
            !runningRef.current[j.id] &&
            !cancelledRef.current[j.id]
          ) {
            void runJobRef.current?.(j);
          }
        });
        return prev;
      });
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") procesarPendientes();
    };

    window.addEventListener("online", procesarPendientes);
    window.addEventListener("focus", procesarPendientes);
    document.addEventListener("visibilitychange", onVisible);
    const intervalo = window.setInterval(procesarPendientes, RETRY_INTERVAL_MS);

    return () => {
      window.removeEventListener("online", procesarPendientes);
      window.removeEventListener("focus", procesarPendientes);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(intervalo);
    };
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
