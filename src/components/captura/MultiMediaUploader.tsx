import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Upload, X, Video, Image as ImageIcon, Calendar, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500 MB

export interface MediaFile {
  file: File;
  preview: string;
  type: 'image' | 'video';
  originalDate: Date | null;
  extractingMetadata: boolean;
}

interface MultiMediaUploaderProps {
  files: MediaFile[];
  onFilesChange: (files: MediaFile[]) => void;
  maxFiles?: number;
  disabled?: boolean;
  showLabel?: boolean;
  required?: boolean;
}

export function MultiMediaUploader({
  files,
  onFilesChange,
  maxFiles = 10,
  disabled = false,
  showLabel = true,
  required = true,
}: MultiMediaUploaderProps) {
  const [extracting, setExtracting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const validTypes = [
    'image/jpeg', 'image/jpg', 'image/png', 'image/webp',
    'video/mp4', 'video/quicktime', 'video/x-m4v', 'video/webm'
  ];

  const extractVideoDate = async (file: File): Promise<Date | null> => {
    // Try to get date from file's lastModified as fallback
    // Note: For actual EXIF/metadata extraction, we'd need a library like exifr
    // But browsers can access lastModified which often reflects the original date
    try {
      // For images, we could use EXIF data
      if (file.type.startsWith('image/')) {
        // Dynamic import for exif extraction (if available)
        try {
          const lastModified = new Date(file.lastModified);
          // Check if it's a reasonable date (not Unix epoch or future)
          const now = new Date();
          if (lastModified.getFullYear() > 2000 && lastModified < now) {
            return lastModified;
          }
        } catch {
          return null;
        }
      }
      
      // For videos, use lastModified
      if (file.type.startsWith('video/')) {
        const lastModified = new Date(file.lastModified);
        const now = new Date();
        if (lastModified.getFullYear() > 2000 && lastModified < now) {
          return lastModified;
        }
      }
      
      return null;
    } catch (error) {
      console.error('Error extracting date:', error);
      return null;
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    
    if (files.length + selectedFiles.length > maxFiles) {
      toast.error(`Máximo ${maxFiles} archivos permitidos`);
      return;
    }

    setExtracting(true);

    const newFiles: MediaFile[] = [];

    for (const file of selectedFiles) {
      // Validate type
      if (!validTypes.includes(file.type)) {
        toast.error(`Formato no válido: ${file.name}`);
        continue;
      }

      // Validate size (max 500MB)
      if (file.size > MAX_FILE_SIZE) {
        toast.error(
          `Archivo muy grande: ${file.name} (${Math.round(file.size / (1024 * 1024))} MB, máx. 500 MB)`,
          {
            description:
              "Recorta el video en tu teléfono (deja solo el momento de la captura) o graba el siguiente en menor calidad, y vuelve a intentarlo.",
            duration: 10000,
          }
        );
        continue;
      }

      try {
        await file.slice(0, 1).arrayBuffer();
      } catch {
        toast.error(`No se puede leer ${file.name}`, {
          description: "Elige el video otra vez desde la galería del teléfono.",
        });
        continue;
      }

      if (file.type.startsWith('video/') && file.size > 250 * 1024 * 1024) {
        const conn = (navigator as any)?.connection?.effectiveType as string | undefined;
        const lenta = conn === "2g" || conn === "slow-2g" || conn === "3g";
        toast.warning(`El video ${file.name} es muy pesado (${Math.round(file.size / (1024 * 1024))} MB)`, {
          description: lenta
            ? "Con la señal actual puede tardar más de 15 minutos. Te conviene recortarlo o grabar en menor calidad."
            : "Puede tardar varios minutos en enviarse. Si puedes, recórtalo antes de subirlo.",
          duration: 10000,
        });
      }

      const type = file.type.startsWith('video/') ? 'video' : 'image';
      const preview = URL.createObjectURL(file);

      // Fecha del archivo; si no se detecta, se usa el reloj del dispositivo.
      const originalDate = (await extractVideoDate(file)) ?? new Date();

      newFiles.push({
        file,
        preview,
        type,
        originalDate,
        extractingMetadata: false,
      });
    }

    onFilesChange([...files, ...newFiles]);
    setExtracting(false);

    // Reset input
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const removeFile = (index: number) => {
    const fileToRemove = files[index];
    URL.revokeObjectURL(fileToRemove.preview);
    
    const newFiles = files.filter((_, i) => i !== index);
    onFilesChange(newFiles);
  };


  return (
    <div className="space-y-4">
      <div className="space-y-2">
        {showLabel && <Label>Fotos/Videos de la Captura{required ? " *" : ""}</Label>}
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/quicktime,video/x-m4v,video/webm"
            onChange={handleFileSelect}
            multiple
            disabled={disabled || files.length >= maxFiles || extracting}
            className="cursor-pointer"
          />
          {extracting && (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Puedes subir hasta {maxFiles} archivos (JPG, PNG, WEBP, MP4, MOV) • Máx. 500 MB cada uno.
          El archivo comenzará a enviarse inmediatamente después de registrar la captura.
        </p>
      </div>

      {files.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {files.map((mediaFile, index) => (
            <Card key={index} className="p-3 relative">
              <Button
                type="button"
                variant="destructive"
                size="icon"
                className="absolute -top-2 -right-2 h-6 w-6 rounded-full z-10"
                onClick={() => removeFile(index)}
                disabled={disabled}
              >
                <X className="h-3 w-3" />
              </Button>

              <div className="space-y-2">
                {/* Preview */}
                <div className="relative aspect-video bg-muted rounded-md overflow-hidden">
                  {mediaFile.type === 'video' ? (
                    <video
                      src={mediaFile.preview}
                      className="w-full h-full object-cover"
                      muted
                      playsInline
                    />
                  ) : (
                    <img
                      src={mediaFile.preview}
                      alt={`Preview ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute top-2 left-2">
                    {mediaFile.type === 'video' ? (
                      <Video className="h-5 w-5 text-white drop-shadow-lg" />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-white drop-shadow-lg" />
                    )}
                  </div>
                </div>

                {/* File info */}
                <div className="text-xs text-muted-foreground truncate">
                  {mediaFile.file.name}
                </div>

                {/* Date/time info (automática, no editable por el equipo) */}
                <div className="flex items-center gap-2 text-xs">
                  <Calendar className="h-3 w-3 text-muted-foreground" />
                  <span className="text-foreground">
                    {format(mediaFile.originalDate ?? new Date(), "dd MMM yyyy HH:mm", { locale: es })}
                  </span>
                </div>

              </div>
            </Card>
          ))}
        </div>
      )}

      {files.length === 0 && (
        <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center">
          <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">
            Selecciona fotos o videos de tu captura
          </p>
        </div>
      )}
    </div>
  );
}
