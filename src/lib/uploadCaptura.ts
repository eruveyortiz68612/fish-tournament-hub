import * as tus from "tus-js-client";
import { supabase } from "@/integrations/supabase/client";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const CHUNK_SIZE = 6 * 1024 * 1024; // requerido por Storage (6MB)
const BUCKET = "capturas";

export interface UploadHandle {
  promise: Promise<void>;
  abort: () => void;
}

/**
 * Sube un archivo al bucket de capturas de forma reanudable, reportando avance.
 * Si el corte de red interrumpe la subida, tus reanuda desde el último bloque.
 */
export function uploadResumable(
  path: string,
  file: File,
  onProgress?: (percent: number) => void
): UploadHandle {
  let upload: tus.Upload | null = null;
  let aborted = false;

  const promise = new Promise<void>(async (resolve, reject) => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sesión expirada, vuelve a iniciar sesión");
      if (aborted) return reject(new Error("Subida cancelada"));

      upload = new tus.Upload(file, {
        endpoint: `${SUPABASE_URL}/storage/v1/upload/resumable`,
        retryDelays: [0, 1000, 3000, 6000, 12000],
        headers: {
          authorization: `Bearer ${token}`,
          "x-upsert": "false",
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
        onError: (error) => reject(error),
        onProgress: (sent, total) => {
          if (total > 0) onProgress?.(Math.round((sent / total) * 100));
        },
        onSuccess: () => {
          onProgress?.(100);
          resolve();
        },
      });

      const previous = await upload.findPreviousUploads();
      if (previous.length > 0) upload.resumeFromPreviousUpload(previous[0]);
      upload.start();
    } catch (err) {
      reject(err);
    }
  });

  return {
    promise,
    abort: () => {
      aborted = true;
      upload?.abort(true).catch(() => null);
    },
  };
}

/** Sube con reintentos completos si la subida reanudable falla por completo. */
export async function uploadWithRetry(
  path: string,
  file: File,
  onProgress?: (percent: number) => void,
  maxAttempts = 2
): Promise<{ success: boolean; error?: any; abort?: () => void }> {
  let lastError: any = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const handle = uploadResumable(path, file, onProgress);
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
