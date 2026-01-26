import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Upload, X, Image, Video, FileImage } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface MediaUploaderProps {
  value: string | null;
  onChange: (url: string | null) => void;
  accept?: string;
  maxSizeMB?: number;
}

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const ACCEPTED_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/mov"];

export const MediaUploader = ({ 
  value, 
  onChange, 
  accept = "image/*,video/*",
  maxSizeMB = 100 
}: MediaUploaderProps) => {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size
    const maxBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(`El archivo es muy grande. Máximo ${maxSizeMB}MB`);
      return;
    }

    // Validate file type
    const isImage = ACCEPTED_IMAGE_TYPES.includes(file.type);
    const isVideo = ACCEPTED_VIDEO_TYPES.includes(file.type);
    
    if (!isImage && !isVideo) {
      toast.error("Formato no soportado. Usa JPG, PNG, WEBP, MP4 o MOV");
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `posts/${fileName}`;

      // Simulate progress (Supabase doesn't provide upload progress directly)
      const progressInterval = setInterval(() => {
        setProgress(prev => Math.min(prev + 10, 90));
      }, 200);

      const { error: uploadError } = await supabase.storage
        .from("marketing-media")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      clearInterval(progressInterval);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from("marketing-media")
        .getPublicUrl(filePath);

      setProgress(100);
      onChange(publicUrl);
      toast.success("Archivo subido exitosamente");
    } catch (error: any) {
      console.error("Error uploading:", error);
      toast.error(error.message || "Error al subir archivo");
    } finally {
      setUploading(false);
      setProgress(0);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  const handleRemove = async () => {
    if (!value) return;

    try {
      // Extract file path from URL
      const url = new URL(value);
      const pathParts = url.pathname.split("/");
      const bucketIndex = pathParts.findIndex(p => p === "marketing-media");
      if (bucketIndex >= 0) {
        const filePath = pathParts.slice(bucketIndex + 1).join("/");
        
        await supabase.storage
          .from("marketing-media")
          .remove([filePath]);
      }
    } catch (error) {
      console.error("Error removing file:", error);
    }

    onChange(null);
  };

  const isVideo = value?.includes(".mp4") || value?.includes(".mov");

  return (
    <div className="space-y-2">
      {value ? (
        <div className="relative rounded-lg overflow-hidden border bg-muted">
          {isVideo ? (
            <video 
              src={value} 
              controls 
              className="w-full max-h-48 object-contain"
            />
          ) : (
            <img 
              src={value} 
              alt="Preview" 
              className="w-full max-h-48 object-contain"
            />
          )}
          <Button
            type="button"
            variant="destructive"
            size="icon"
            className="absolute top-2 right-2 h-8 w-8"
            onClick={handleRemove}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div
          onClick={() => inputRef.current?.click()}
          className={cn(
            "border-2 border-dashed rounded-lg p-6 text-center cursor-pointer",
            "hover:border-primary hover:bg-muted/50 transition-colors",
            uploading && "pointer-events-none opacity-50"
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            onChange={handleFileSelect}
            className="hidden"
          />
          <div className="flex flex-col items-center gap-2">
            <div className="flex gap-2 text-muted-foreground">
              <Image className="h-8 w-8" />
              <Video className="h-8 w-8" />
            </div>
            <p className="text-sm font-medium">
              {uploading ? "Subiendo..." : "Arrastra o haz clic para subir"}
            </p>
            <p className="text-xs text-muted-foreground">
              JPG, PNG, WEBP, MP4, MOV (máx. {maxSizeMB}MB)
            </p>
          </div>
        </div>
      )}

      {uploading && (
        <Progress value={progress} className="h-2" />
      )}
    </div>
  );
};
