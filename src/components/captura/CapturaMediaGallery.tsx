import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, Video, Image as ImageIcon, Calendar, Loader2, Eye, Upload, AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import { uploadWithRetry } from "@/lib/uploadCaptura";
import { MAX_FILE_SIZE } from "@/components/captura/MultiMediaUploader";

interface MediaItem {
  id: string;
  media_url: string;
  media_type: 'image' | 'video';
  original_filename: string | null;
  original_date: string | null;
  signedUrl?: string;
}

interface CapturaMediaGalleryProps {
  capturaId: string;
  primaryMediaUrl?: string | null;
  /** Permite agregar fotos o videos adicionales a esta captura */
  allowUpload?: boolean;
  /** Momento en que se registró la captura, para distinguir un envío activo de uno perdido. */
  capturaCreatedAt?: string | null;
}

export function CapturaMediaGallery({ capturaId, primaryMediaUrl, allowUpload = false, capturaCreatedAt }: CapturaMediaGalleryProps) {
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState(0);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadMedia();
  }, [capturaId]);

  // Si el video aún viene en camino, revisar solo cada 15 s
  useEffect(() => {
    if (loading || mediaItems.length > 0) return;
    const t = window.setInterval(() => { loadMedia(); }, 15000);
    return () => clearInterval(t);
  }, [loading, mediaItems.length, capturaId]);

  useEffect(() => {
    if (!uploading) return;
    let wakeLock: { release?: () => Promise<void> } | null = null;
    void (async () => {
      try {
        wakeLock = await (navigator as any).wakeLock?.request?.("screen");
      } catch {
        // El teléfono puede no permitirlo; la transferencia continúa.
      }
    })();
    return () => { void wakeLock?.release?.(); };
  }, [uploading]);

  const describeUploadError = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error || "");
    const status = message.match(/response code:\s*(\d{3})/i)?.[1];
    const responseText = message.match(/response text:\s*([^,]+(?:,[^,]+)*?)(?:, request id:|$)/i)?.[1]?.trim();
    const serverDetail = [status ? `Código ${status}` : null, responseText].filter(Boolean).join(" · ");
    if (/sesión|jwt|unauthorized|401/i.test(message)) return "Tu sesión venció. Vuelve a iniciar sesión y reintenta.";
    if (/row-level|policy|forbidden|403/i.test(message)) {
      return serverDetail
        ? `El servidor rechazó el archivo (${serverDetail}). Reintenta; si continúa, comunícate con la organización.`
        : "El servidor rechazó el archivo. Reintenta; si continúa, comunícate con la organización.";
    }
    if (/network|fetch|timeout|offline|stalled|detuvo/i.test(message)) return "La conexión se interrumpió. Puedes reintentar sin elegir el video otra vez.";
    if (/not found|404/i.test(message)) return "El intento anterior ya no existe. Reintenta para comenzar uno nuevo.";
    return serverDetail || message || "No se pudo enviar el video. Reintenta con la app abierta.";
  };

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    if (uploading) return;
    setUploading(true);
    setUploadError(null);
    setPendingFiles(files);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Debes iniciar sesión");
      let ok = 0;
      for (const [i, original_file] of files.entries()) {
        if (original_file.size > MAX_FILE_SIZE) {
          toast.error(`Archivo muy grande: ${original_file.name} (máx. 500 MB)`, {
            description: "Recorta el video en tu teléfono y vuelve a intentarlo.",
          });
          continue;
        }
        try {
          await original_file.slice(0, 1).arrayBuffer();
        } catch {
          toast.error(`No se puede leer ${original_file.name}. Elígelo otra vez.`);
          continue;
        }
        const file = original_file;
        const ext = file.name.split('.').pop() || 'bin';
        const fileName = `${user.id}/${Date.now()}_extra_${i}.${ext}`;
        setProgressLabel(`Enviando ${original_file.name}...`);
        setProgressPercent(0);
        const up = await uploadWithRetry(fileName, file, p => setProgressPercent(p));
        if (!up.success) {
          const detail = describeUploadError(up.error);
          console.error("Error reenviando video:", up.error);
          setUploadError(detail);
          toast.error(`No se pudo subir ${original_file.name}`, { description: detail, duration: 10000 });
          continue;
        }
        const original = new Date(original_file.lastModified);
        const fecha = original.getFullYear() > 2000 && original < new Date() ? original : new Date();
        const { error: insErr } = await supabase.from('captura_media').insert({
          captura_id: capturaId,
          media_url: fileName,
          media_type: file.type.startsWith('video/') ? 'video' : 'image',
          original_filename: file.name,
          file_size_bytes: file.size,
          original_date: fecha.toISOString(),
        });
        if (insErr) {
          await supabase.storage.from('capturas').remove([fileName]).catch(() => null);
          const detail = describeUploadError(insErr);
          console.error("Error adjuntando video a la captura:", insErr);
          setUploadError(detail);
          toast.error(`No se pudo adjuntar ${file.name}`, { description: detail, duration: 10000 });
          continue;
        }
        ok++;
      }
      if (ok > 0) {
        setPendingFiles([]);
        setUploadError(null);
        toast.success(`${ok} archivo(s) agregados a la captura`);
        await loadMedia();
      }
    } catch (err: any) {
      toast.error(err.message || "Error al subir archivos");
    } finally {
      setUploading(false);
      setProgressLabel("");
      setProgressPercent(0);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const handleExtraUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await uploadFiles(Array.from(e.target.files || []));
  };


  const loadMedia = async () => {
    setLoading(true);
    try {
      // First, try to get from captura_media table
      const { data: mediaData, error } = await supabase
        .from('captura_media')
        .select('*')
        .eq('captura_id', capturaId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error loading media:', error);
      }

      let items: MediaItem[] = [];

      if (mediaData && mediaData.length > 0) {
        // Load signed URLs for each media
        const itemsWithUrls = await Promise.all(
          mediaData.map(async (item) => {
            const signedUrl = await getSignedUrl(item.media_url);
            return {
              id: item.id,
              media_url: item.media_url,
              media_type: item.media_type as 'image' | 'video',
              original_filename: item.original_filename,
              original_date: item.original_date,
              signedUrl,
            };
          })
        );
        items = itemsWithUrls;
      } else if (primaryMediaUrl) {
        // Fallback to legacy single media_url
        const signedUrl = await getSignedUrl(primaryMediaUrl);
        const isVideo = isVideoFile(primaryMediaUrl);
        items = [{
          id: 'primary',
          media_url: primaryMediaUrl,
          media_type: isVideo ? 'video' : 'image',
          original_filename: null,
          original_date: null,
          signedUrl,
        }];
      }

      setMediaItems(items);
    } catch (err) {
      console.error('Error in loadMedia:', err);
    } finally {
      setLoading(false);
    }
  };

  const getSignedUrl = async (mediaUrl: string): Promise<string | undefined> => {
    try {
      // Extract path from URL if needed
      let filePath = mediaUrl;
      if (filePath.includes('/capturas/')) {
        const parts = filePath.split('/capturas/');
        filePath = parts[1] || filePath;
      }

      // Already a signed URL
      if (filePath.startsWith('http') && filePath.includes('token=')) {
        return filePath;
      }

      const { data, error } = await supabase.storage
        .from('capturas')
        .createSignedUrl(filePath, 3600);

      if (error) {
        console.error('Error creating signed URL:', error);
        return undefined;
      }

      return data.signedUrl;
    } catch (err) {
      console.error('Error generating signed URL:', err);
      return undefined;
    }
  };

  const isVideoFile = (url: string) => {
    const videoExtensions = ['.mp4', '.mov', '.avi', '.webm', '.m4v'];
    return videoExtensions.some(ext => url.toLowerCase().includes(ext));
  };

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : mediaItems.length - 1));
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev < mediaItems.length - 1 ? prev + 1 : 0));
  };

  if (loading) {
    return (
      <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const uploadControl = allowUpload ? (
    <div className="mt-2">
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        className="hidden"
        accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/quicktime,video/x-m4v,video/webm"
        onChange={handleExtraUpload}
      />
      <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => uploadInputRef.current?.click()}>
        {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
        Agregar fotos o videos
      </Button>
      {uploading && progressLabel && (
        <div className="mt-2 space-y-1">
          <p className="text-xs text-muted-foreground">{progressLabel} {progressPercent}%</p>
          <Progress value={progressPercent} className="h-1.5" />
        </div>
      )}
      {!uploading && uploadError && (
        <div className="mt-2 space-y-2">
          <p className="text-xs text-destructive">{uploadError}</p>
          <div className="flex flex-wrap gap-2">
            {pendingFiles.length > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={() => void uploadFiles(pendingFiles)}>
                Reintentar
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => uploadInputRef.current?.click()}>
              Elegir video otra vez
            </Button>
          </div>
        </div>
      )}
      <p className="text-xs text-muted-foreground mt-1">
        Puedes sumar material adicional mientras el torneo siga abierto. Máx. 500 MB por archivo.
      </p>
    </div>
  ) : null;

  if (mediaItems.length === 0) {
    const createdAtMs = capturaCreatedAt ? new Date(capturaCreatedAt).getTime() : Date.now();
    const noRecibido = Number.isFinite(createdAtMs) && Date.now() - createdAtMs >= 10 * 60 * 1000;
    return (
      <div>
        <div className="aspect-video bg-muted rounded-lg flex flex-col items-center justify-center gap-2 text-muted-foreground">
          {noRecibido ? <AlertTriangle className="h-6 w-6 text-destructive" /> : <Loader2 className="h-6 w-6 animate-spin" />}
          <p className="font-medium text-foreground">{noRecibido ? "Video no recibido" : "Video en camino"}</p>
          <p className="text-xs px-6 text-center">
            {noRecibido
              ? "La captura está registrada, pero el archivo no llegó. Solicita al equipo que lo envíe otra vez."
              : "La captura ya está registrada; el equipo sigue enviando el archivo."}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={loadMedia}>
            Buscar de nuevo
          </Button>
        </div>
        {uploadControl}
      </div>
    );
  }

  const currentItem = mediaItems[currentIndex];

  return (
    <>

      <div className="relative aspect-video bg-muted rounded-lg overflow-hidden group">
        {/* Current media */}
        {currentItem.signedUrl ? (
          currentItem.media_type === 'video' ? (
            <video
              src={currentItem.signedUrl}
              className="w-full h-full object-cover"
              controls
            />
          ) : (
            <img
              src={currentItem.signedUrl}
              alt="Captura"
              className="w-full h-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
              onClick={() => setDialogOpen(true)}
            />
          )
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
            <p>No se pudo cargar el medio</p>
          </div>
        )}

        {/* Media type indicator */}
        <div className="absolute top-2 left-2">
          {currentItem.media_type === 'video' ? (
            <Badge variant="secondary" className="flex items-center gap-1">
              <Video className="h-3 w-3" />
              Video
            </Badge>
          ) : (
            <Badge variant="secondary" className="flex items-center gap-1">
              <ImageIcon className="h-3 w-3" />
              Imagen
            </Badge>
          )}
        </div>

        {/* Original date badge */}
        {currentItem.original_date && (
          <div className="absolute top-2 right-2">
            <Badge variant="outline" className="bg-background/80 flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {format(new Date(currentItem.original_date), "dd/MM/yy HH:mm", { locale: es })}
            </Badge>
          </div>
        )}

        {/* Navigation arrows */}
        {mediaItems.length > 1 && (
          <>
            <Button
              variant="secondary"
              size="icon"
              className="absolute left-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
              onClick={goToPrevious}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
              onClick={goToNext}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </>
        )}

        {/* View button */}
        {currentItem.signedUrl && currentItem.media_type === 'image' && (
          <Button
            variant="secondary"
            size="sm"
            className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => setDialogOpen(true)}
          >
            <Eye className="h-4 w-4 mr-2" />
            Ver
          </Button>
        )}

        {/* Pagination dots */}
        {mediaItems.length > 1 && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
            {mediaItems.map((_, idx) => (
              <button
                key={idx}
                className={`w-2 h-2 rounded-full transition-colors ${
                  idx === currentIndex ? 'bg-white' : 'bg-white/50'
                }`}
                onClick={() => setCurrentIndex(idx)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Thumbnails */}
      {mediaItems.length > 1 && (
        <div className="flex gap-2 mt-2 overflow-x-auto pb-2">
          {mediaItems.map((item, idx) => (
            <button
              key={item.id}
              className={`relative flex-shrink-0 w-16 h-16 rounded-md overflow-hidden border-2 transition-colors ${
                idx === currentIndex ? 'border-primary' : 'border-transparent'
              }`}
              onClick={() => setCurrentIndex(idx)}
            >
              {item.signedUrl ? (
                item.media_type === 'video' ? (
                  <div className="w-full h-full bg-muted flex items-center justify-center">
                    <Video className="h-4 w-4 text-muted-foreground" />
                  </div>
                ) : (
                  <img
                    src={item.signedUrl}
                    alt={`Thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                )
              ) : (
                <div className="w-full h-full bg-muted" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Media info */}
      {currentItem.original_date && (
        <div className="mt-2 text-xs text-muted-foreground flex items-center gap-2">
          <Calendar className="h-3 w-3" />
          Fecha original: {format(new Date(currentItem.original_date), "dd 'de' MMMM 'de' yyyy 'a las' HH:mm", { locale: es })}
        </div>
      )}

      {uploadControl}



      {/* Fullscreen dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {currentItem.media_type === 'video' ? (
                <>
                  <Video className="h-4 w-4" />
                  Video de la Captura
                </>
              ) : (
                <>
                  <ImageIcon className="h-4 w-4" />
                  Imagen de la Captura
                </>
              )}
              {mediaItems.length > 1 && (
                <span className="text-muted-foreground font-normal">
                  ({currentIndex + 1} de {mediaItems.length})
                </span>
              )}
            </DialogTitle>
          </DialogHeader>
          {currentItem.signedUrl && (
            <div className="w-full">
              {currentItem.media_type === 'video' ? (
                <video
                  src={currentItem.signedUrl}
                  controls
                  className="w-full h-auto rounded-lg"
                  autoPlay
                />
              ) : (
                <img
                  src={currentItem.signedUrl}
                  alt="Captura completa"
                  className="w-full h-auto rounded-lg"
                />
              )}
              {currentItem.original_date && (
                <p className="mt-2 text-sm text-muted-foreground flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Fecha original: {format(new Date(currentItem.original_date), "dd 'de' MMMM 'de' yyyy 'a las' HH:mm", { locale: es })}
                </p>
              )}
            </div>
          )}
          {mediaItems.length > 1 && (
            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={goToPrevious}>
                <ChevronLeft className="h-4 w-4 mr-2" />
                Anterior
              </Button>
              <Button variant="outline" onClick={goToNext}>
                Siguiente
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
