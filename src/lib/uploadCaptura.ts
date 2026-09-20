import * as tus from "tus-js-client";
import { supabase } from "@/integrations/supabase/client";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined;
const STORAGE_URL = SUPABASE_PROJECT_ID
  ? `https://${SUPABASE_PROJECT_ID}.storage.supabase.co`
  : SUPABASE_URL;
const CHUNK_SIZE = 6 * 1024 * 1024; // requerido por Storage (6MB)
const BUCKET = "capturas";
const STALL_TIMEOUT_MS = 45000; // sin avance 45 s => reintentar desde el último bloque
const START_TIMEOUT_MS = 20000; // ningún byte salió en 20 s => avisar de inmediato

export interface UploadHandle {
  promise: Promise<void>;
  abort: () => void;
}

export interface UploadCallbacks {
  onProgress?: (percent: number, sent?: number, total?: number) => void;
  /** Confirma que el teléfono ya empezó a transferir bytes. */
  onStarted?: () => void;
  /** Se avisa cuando la transferencia no alcanzó a iniciar. */
  onNotStarted?: () => void;
  /** Se avisa cuando el envío lleva demasiado tiempo sin avanzar y se reintenta. */
  onStalled?: () => void;
}

export class UploadNotStartedError extends Error {
  constructor() {
    super("El video todavía no se está enviando");
    this.name = "UploadNotStartedError";
  }
}

export class UploadStalledError extends Error {
  constructor() {
    super("El envío se detuvo por falta de conexión");
    this.name = "UploadStalledError";
  }
}

/**
 * Sube un archivo al bucket de capturas de forma reanudable, reportando avance.
 * Si el corte de red interrumpe la subida, tus reanuda desde el último bloque.
 * Si no hay avance durante 45 s, se aborta conservando el progreso para reanudar.
 */
export function uploadResumable(
  path: string,
  file: File,
  callbacks: UploadCallbacks = {}
): UploadHandle {
  const { onProgress, onStarted, onNotStarted, onStalled } = callbacks;
  let upload: tus.Upload | null = null;
  let aborted = false;
  let started = false;
  let stallTimer: number | undefined;
  let startTimer: number | undefined;

  const promise = new Promise<void>(async (resolve, reject) => {
    const clearStall = () => {
      if (stallTimer) {
        clearTimeout(stallTimer);
        stallTimer = undefined;
      }
    };

    const clearStart = () => {
      if (startTimer) {
        clearTimeout(startTimer);
        startTimer = undefined;
      }
    };

    const armStall = () => {
      clearStall();
      stallTimer = window.setTimeout(() => {
        if (aborted) return;
        onStalled?.();
        // abort(false) conserva el fingerprint: el reintento continúa desde el offset
        upload?.abort(false).catch(() => null);
        reject(new UploadStalledError());
      }, STALL_TIMEOUT_MS);
    };

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      let session = sessionData.session;
      // Sesión a punto de vencer: refrescar para que una subida larga no falle a media carga.
      const expiraEn = (session?.expires_at ?? 0) * 1000 - Date.now();
      if (session && expiraEn < 5 * 60 * 1000) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        if (refreshed.session) session = refreshed.session;
      }
      const token = session?.access_token;
      if (!token) throw new Error("Sesión expirada, vuelve a iniciar sesión");
      if (aborted) return reject(new Error("Subida cancelada"));

      upload = new tus.Upload(file, {
        endpoint: `${STORAGE_URL}/storage/v1/upload/resumable`,
        retryDelays: [0, 1000, 3000, 6000, 12000],
        headers: {
          authorization: `Bearer ${token}`,
        },
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true,
        metadata: {
          bucketName: BUCKET,
          objectName: path,
          contentType: file.type || "application/octet-stream",
          cacheControl: "3600",
        },
        chunkSize: CHUNK_SIZE,
        // El fingerprint predeterminado no incluye la ruta de destino. Eso podía
        // reusar una sesión vieja del mismo video para una captura diferente.
        fingerprint: async input =>
          ["captura", path, input.name, input.type, input.size, input.lastModified].join("-"),
        onError: (error) => {
          clearStart();
          clearStall();
          reject(error);
        },
        onProgress: (sent, total) => {
          if (sent > 0 && !started) {
            started = true;
            clearStart();
            onStarted?.();
            armStall();
          }
          if (started) armStall();
          if (total > 0) onProgress?.(Math.round((sent / total) * 100), sent, total);
        },
        onSuccess: () => {
          clearStart();
          clearStall();
          onProgress?.(100);
          resolve();
        },
      });

      const previous = await upload.findPreviousUploads();
      if (previous.length > 0) upload.resumeFromPreviousUpload(previous[0]);
      startTimer = window.setTimeout(() => {
        if (aborted || started) return;
        // Una conexión lenta puede tardar más de 20 s en completar el primer
        // bloque de 6 MB. Avisamos, pero no cancelamos una subida sana.
        onNotStarted?.();
      }, START_TIMEOUT_MS);
      upload.start();
    } catch (err) {
      clearStart();
      clearStall();
      reject(err);
    }
  });

  return {
    promise,
    abort: () => {
      aborted = true;
      if (startTimer) clearTimeout(startTimer);
      if (stallTimer) clearTimeout(stallTimer);
      upload?.abort(true).catch(() => null);
    },
  };
}

/** Sube con reintentos completos si la subida reanudable falla por completo. */
export async function uploadWithRetry(
  path: string,
  file: File,
  onProgress?: (percent: number) => void,
  maxAttempts = 3
): Promise<{ success: boolean; error?: any }> {
  let lastError: any = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const handle = uploadResumable(path, file, { onProgress });
      await handle.promise;
      return { success: true };
    } catch (err) {
      lastError = err;
      console.warn(`Intento ${attempt}/${maxAttempts} falló para ${file.name}:`, err);
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  }
  return { success: false, error: lastError };
}
