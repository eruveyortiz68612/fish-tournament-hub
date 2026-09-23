import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { uploadResumable } from "@/lib/uploadCaptura";
import { offlineDB, PersistedUploadJob, isOfflineStorageAvailable } from "@/lib/offlineDB";
import { trackError, trackEvent } from "@/lib/telemetry";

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
  | "registrando"
  | "preparando"
  | "subiendo"
  | "completado"
  | "error"
  | "cancelado";

export interface UploadJob {
  id: string;
  userId: string;
  payload: CapturaPayload;
  files: QueuedFile[];
  status: JobStatus;
  /** Captura ya creada en el servidor: el juez ya la ve aunque falte el video. */
  capturaId?: string | null;
  currentIndex: number;
  currentPercent: number;
  totalPercent: number;
  currentFileName?: string;
  currentFileSize?: number;
  bytesSent?: number;
  bytesTotal?: number;
  stalled?: boolean;
  notStarted?: boolean;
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

function esErrorDeRed(mensaje?: string | null) {
  return /network|fetch|timeout|Failed to fetch|offline/i.test(mensaje || "");
}

function nuevoId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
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
      const attached = new Set(persisted?.attached || []);
      const baseTs = persisted ? new Date(persisted.created_at).getTime() : Date.now();
      const totalFiles = files.length;

      try {
        const sinSenal = typeof navigator !== "undefined" && navigator.onLine === false;
        if (sinSenal) {
          update(id, {
            status: "esperando",
            stalled: false,
            errorMessage: "Sin señal. Tu captura está guardada y se enviará sola.",
          });
          return;
        }

        // 1) Registrar la captura PRIMERO: es un envío mínimo y el juez ya la ve.
        let capturaId = persisted?.captura_id || job.capturaId || null;
        if (!capturaId) {
          const nuevoCapturaId = nuevoId();
          // Se guarda el id antes de insertar: si se corta la red, el reintento
          // usa el mismo id y nunca se duplica la captura.
          await persist(id, { captura_id: nuevoCapturaId });
          update(id, { status: "registrando", stalled: false, errorMessage: undefined });

          const { error: capturaError } = await supabase.from("capturas").insert({
            id: nuevoCapturaId,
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
            hora_captura: payload.hora_captura || new Date().toISOString(),
          } as any);

          if (capturaError) {
            const duplicada = /duplicate key|already exists/i.test(capturaError.message || "");
            if (duplicada) {
              // La captura ya se había creado con este mismo id: seguimos adelante.
            } else if (esErrorDeRed(capturaError.message)) {
              await persist(id, { captura_id: null });
              update(id, {
                status: "esperando",
                errorMessage: "Sin señal. Tu captura está guardada y se enviará sola.",
              });
              return;
            } else {
              await persist(id, { captura_id: null });
              throw capturaError;
            }
          }

          capturaId = nuevoCapturaId;
          update(id, { capturaId });
          toast.success("Captura registrada. El juez ya la ve", {
            description:
              totalFiles > 0
                ? "Tu video se sigue enviando en segundo plano."
                : "Pendiente de validación.",
          });
        } else {
          update(id, { capturaId, status: "registrando" });
        }

        // 2) Subir los archivos y adjuntarlos uno por uno.
        for (let i = 0; i < files.length; i++) {
          if (cancelledRef.current[id]) return;
          const qf = files[i];
          if (alreadyUploaded.has(qf.file.name) && attached.has(qf.file.name)) {
            update(id, { totalPercent: Math.round(((i + 1) / totalFiles) * 100) });
            continue;
          }

          const file = qf.file;
          let fileName = uploaded.find(u => u.originalName === qf.file.name)?.fileName || "";

          if (!alreadyUploaded.has(qf.file.name)) {
            const ext = (file.name.split(".").pop() || "bin").toLowerCase();
            fileName = `${userId}/${baseTs}_${i}.${ext}`;
            update(id, {
              status: "subiendo",
              currentIndex: i,
              currentPercent: 0,
              bytesSent: 0,
              bytesTotal: file.size,
              stalled: false,
              notStarted: false,
              currentFileName: qf.file.name,
              currentFileSize: file.size,
            });

            let ok = false;
            const maxAttempts = 3;
            const inicioSubida = Date.now();
            const baseTelemetria = {
              archivo_tipo: qf.type,
              tamano_mb: Math.round((file.size / (1024 * 1024)) * 10) / 10,
              extension: (file.name.split(".").pop() || "").toLowerCase(),
            };
            trackEvent("upload_inicio", { area: "captura", detalle: baseTelemetria });
            for (let attempt = 1; attempt <= maxAttempts && !ok; attempt++) {
              try {
                const handle = uploadResumable(fileName, file, {
                  onProgress: (percent, sent, total) => {
                    update(id, {
                      currentPercent: percent,
                      bytesSent: sent,
                      bytesTotal: total,
                      stalled: false,
                       notStarted: false,
                      totalPercent: Math.round(((i + percent / 100) / totalFiles) * 100),
                    });
                  },
                   onStarted: () => update(id, { notStarted: false }),
                    onNotStarted: () => update(id, {
                      notStarted: true,
                      errorMessage: "El video está tardando en comenzar. Mantén la app abierta; el envío continúa.",
                    }),
                  onStalled: () => {
                    update(id, { stalled: true });
                    trackEvent("upload_estancado", { nivel: "warn", area: "captura", detalle: { ...baseTelemetria, intento: attempt } });
                  },
                });
                abortRefs.current[id] = handle.abort;
                await handle.promise;
                ok = true;
                trackEvent("upload_exito", {
                  area: "captura",
                  detalle: { ...baseTelemetria, intento: attempt },
                  duracionMs: Date.now() - inicioSubida,
                });
              } catch (err) {
                if (cancelledRef.current[id]) return;
                console.warn(`Fallo subiendo ${file.name} (intento ${attempt})`, err);
                trackError(
                  attempt < maxAttempts ? "upload_reintento" : "upload_error",
                  err,
                  {
                    ...baseTelemetria,
                    intento: attempt,
                    transcurrido_ms: Date.now() - inicioSubida,
                    conexion_online: typeof navigator !== "undefined" ? navigator.onLine : null,
                  },
                  "captura",
                );
                if (attempt < maxAttempts) await new Promise(r => setTimeout(r, 1500 * attempt));
              }
            }
            update(id, { stalled: false });

            if (!ok) {
              const offline = typeof navigator !== "undefined" && navigator.onLine === false;
              update(id, {
                status: offline ? "esperando" : "error",
                notStarted: false,
                errorMessage: offline
                  ? "Captura registrada. El video se enviará al recuperar señal."
                  : "El video todavía no se está enviando. Toca Reintentar.",
              });
              await persist(id, { attempts: (persistedRef.current[id]?.attempts || 0) + 1 });
              return;
            }

            uploaded.push({
              fileName,
              originalName: qf.file.name,
              type: qf.type,
              size: file.size,
              originalDate: qf.originalDate ? qf.originalDate.toISOString() : null,
            });
            alreadyUploaded.add(qf.file.name);
            await persist(id, { uploaded });
          }

          // 3) Adjuntar el archivo a la captura ya registrada
          const meta = uploaded.find(u => u.originalName === qf.file.name);
          if (!meta) {
            throw new Error(`No se encontró el archivo enviado: ${qf.file.name}`);
          }
          const { error: mediaError } = await supabase.from("captura_media").insert({
            captura_id: capturaId,
            media_url: meta.fileName,
            media_type: meta.type,
            original_filename: meta.originalName,
            file_size_bytes: meta.size,
            original_date: meta.originalDate,
          });

          if (mediaError) {
            if (esErrorDeRed(mediaError.message)) {
              update(id, {
                status: "esperando",
                errorMessage: "Captura registrada. El video se adjuntará al recuperar señal.",
              });
              return;
            }
            console.error("Error registrando archivo:", mediaError);
            trackError("captura_media_error", mediaError, { archivo_tipo: meta.type }, "captura");
          }

          attached.add(qf.file.name);
          await persist(id, { attached: Array.from(attached) });
          update(id, { totalPercent: Math.round(((i + 1) / totalFiles) * 100) });
        }

        if (cancelledRef.current[id]) return;

        await removePersisted(id);
        update(id, { status: "completado", totalPercent: 100 });
        if (totalFiles > 0) {
          toast.success("Video enviado. Tu captura está completa");
        }

        setTimeout(() => {
          setJobs(prev => prev.filter(j => j.id !== id));
        }, 6000);
      } catch (error: any) {
        console.error("Error al registrar captura:", error);
        trackError("captura_registro_error", error, { archivos: totalFiles }, "captura");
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
        attached: [],
        captura_id: null,
        created_at: new Date().toISOString(),
        attempts: 0,
      };
      persistedRef.current[id] = persisted;
      setJobs(prev => [...prev, job]);
      cancelledRef.current[id] = false;

      // El registro y la transferencia comienzan de inmediato. El respaldo local
      // se hace en paralelo y nunca bloquea el primer byte del video.
      void runJob(job);
      void offlineDB.saveUploadJob(persisted).catch(e => {
        console.warn("No se pudo guardar el envío pendiente:", e);
        toast.warning("El envío está activo, pero mantén la app abierta hasta que termine.");
      }).finally(() => {
        const latest = persistedRef.current[id];
        if (latest) void offlineDB.saveUploadJob(latest).catch(() => null);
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
          void runJob({ ...job, status: "registrando", currentPercent: 0 });
        }
        return prev.map(j =>
          j.id === id ? { ...j, status: "registrando" as JobStatus, errorMessage: undefined } : j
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
        if (!isOfflineStorageAvailable()) return;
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
              capturaId: p.captura_id || null,
              status: "esperando" as JobStatus,
              currentIndex: 0,
              currentPercent: 0,
              totalPercent: 0,
              errorMessage: p.captura_id
                ? "Captura registrada. Falta enviar el video, se reanudará solo."
                : "Envío pendiente, se reanudará en cuanto haya señal.",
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
    ["registrando", "preparando", "subiendo"].includes(j.status)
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

  // Evitar que la pantalla se apague mientras se envía (frena la subida)
  useEffect(() => {
    if (!hayEnvioActivo) return;
    let sentinel: any = null;
    let liberado = false;

    const pedir = async () => {
      try {
        const wl = (navigator as any).wakeLock;
        if (!wl?.request) return;
        sentinel = await wl.request("screen");
      } catch {
        /* el teléfono no lo permite: no pasa nada */
      }
    };
    const alVolver = () => {
      if (!liberado && document.visibilityState === "visible" && !sentinel) void pedir();
    };

    void pedir();
    document.addEventListener("visibilitychange", alVolver);

    return () => {
      liberado = true;
      document.removeEventListener("visibilitychange", alVolver);
      try {
        sentinel?.release?.();
      } catch {
        /* noop */
      }
    };
  }, [hayEnvioActivo]);

  return (
    <UploadQueueContext.Provider
      value={{ jobs, enqueueCaptura, cancelJob, retryJob, dismissJob }}
    >
      {children}
    </UploadQueueContext.Provider>
  );
}
