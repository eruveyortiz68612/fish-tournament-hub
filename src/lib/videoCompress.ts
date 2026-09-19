/**
 * Compresión de video en el dispositivo (sin dependencias nativas).
 * Usa <video> + <canvas> + MediaRecorder para regrabar el video a 720p.
 *
 * Reglas de seguridad:
 * - Solo se intenta con archivos realmente pesados (> 80 MB).
 * - Solo con videos cortos (<= 90 s): regrabar es en tiempo real, en videos
 *   largos tarda más que subir el original.
 * - Si el avance se detiene 15 s (pantalla bloqueada, app en segundo plano,
 *   teléfono limitado) se aborta y se envía el archivo original.
 * - La velocidad de reproducción NO se acelera: eso alteraría el video que
 *   revisa el juez.
 */

export const COMPRESS_THRESHOLD_BYTES = 80 * 1024 * 1024; // 80 MB
export const MAX_COMPRESS_DURATION_S = 90; // videos más largos se envían tal cual
const STALL_TIMEOUT_MS = 15000;
const TARGET_HEIGHT = 720;
const TARGET_VIDEO_BITRATE = 2_500_000; // ~2.5 Mbps
const TARGET_AUDIO_BITRATE = 96_000;

function pickMimeType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  for (const t of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(t)) return t;
    } catch {
      /* noop */
    }
  }
  return null;
}

export function shouldCompress(file: File): boolean {
  return (
    file.type.startsWith("video/") &&
    file.size > COMPRESS_THRESHOLD_BYTES &&
    pickMimeType() !== null &&
    typeof HTMLCanvasElement !== "undefined" &&
    typeof (HTMLCanvasElement.prototype as any).captureStream === "function"
  );
}

/**
 * Regraba el video a 720p. Devuelve el archivo original si algo falla,
 * si el video es largo, si se atasca o si el resultado no es más ligero.
 */
export async function compressVideo(
  file: File,
  onProgress?: (percent: number) => void
): Promise<File> {
  if (!shouldCompress(file)) return file;

  const mimeType = pickMimeType();
  if (!mimeType) return file;

  const url = URL.createObjectURL(file);
  let raf = 0;
  let watchdog: number | undefined;

  try {
    const video = document.createElement("video");
    video.src = url;
    video.muted = true;
    video.playsInline = true;
    (video as any).preload = "auto";

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Tiempo de espera agotado")), 20000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error("No se pudo leer el video"));
      };
    });

    const duration = isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    // Videos largos: regrabar tomaría lo mismo que dura el video. Mejor enviar el original.
    if (!duration || duration > MAX_COMPRESS_DURATION_S) return file;

    const srcW = video.videoWidth;
    const srcH = video.videoHeight;
    if (!srcW || !srcH) return file;

    // No agrandar videos que ya son pequeños
    const scale = srcH > TARGET_HEIGHT ? TARGET_HEIGHT / srcH : 1;
    const width = Math.round((srcW * scale) / 2) * 2;
    const height = Math.round((srcH * scale) / 2) * 2;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    const canvasStream = (canvas as any).captureStream(30) as MediaStream;

    // Intentar conservar el audio original
    try {
      const withAudio = video as any;
      if (typeof withAudio.captureStream === "function") {
        const vStream: MediaStream = withAudio.captureStream();
        vStream.getAudioTracks().forEach((t) => canvasStream.addTrack(t));
      }
    } catch {
      /* sin audio, el video igual sirve para validar */
    }

    const recorder = new MediaRecorder(canvasStream, {
      mimeType,
      videoBitsPerSecond: TARGET_VIDEO_BITRATE,
      audioBitsPerSecond: TARGET_AUDIO_BITRATE,
    });

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const recorderStopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.start(1000);
    await video.play();

    const draw = () => {
      ctx.drawImage(video, 0, 0, width, height);
      onProgress?.(Math.min(99, Math.round((video.currentTime / duration) * 100)));
      raf = requestAnimationFrame(draw);
    };
    draw();

    // Vigilante: si el tiempo del video no avanza en 15 s, abortamos.
    let stalled = false;
    const finished = await new Promise<"fin" | "atasco">((resolve) => {
      let lastTime = -1;
      let lastChange = Date.now();

      video.onended = () => resolve("fin");

      watchdog = window.setInterval(() => {
        if (video.currentTime > lastTime + 0.05) {
          lastTime = video.currentTime;
          lastChange = Date.now();
          return;
        }
        if (Date.now() - lastChange > STALL_TIMEOUT_MS) {
          stalled = true;
          resolve("atasco");
        }
      }, 2000);
    });

    if (watchdog) clearInterval(watchdog);
    cancelAnimationFrame(raf);
    if (recorder.state !== "inactive") recorder.stop();
    await recorderStopped;
    video.pause();

    if (finished === "atasco" || stalled) {
      console.warn("La optimización del video se detuvo; se enviará el original.");
      return file;
    }

    const outType = mimeType.split(";")[0];
    const blob = new Blob(chunks, { type: outType });
    onProgress?.(100);

    if (!blob.size || blob.size >= file.size) return file;

    const ext = outType.includes("mp4") ? "mp4" : "webm";
    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}_720p.${ext}`, {
      type: outType,
      lastModified: file.lastModified,
    });
  } catch (err) {
    console.warn("No se pudo comprimir el video, se enviará el original:", err);
    return file;
  } finally {
    if (watchdog) clearInterval(watchdog);
    cancelAnimationFrame(raf);
    URL.revokeObjectURL(url);
  }
}
