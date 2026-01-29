import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Camera, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";

interface TeamLogoUploaderProps {
  equipoId: string;
  currentLogoUrl: string | null;
  teamName: string;
  onLogoUpdated: (newUrl: string | null) => void;
}

export const TeamLogoUploader = ({
  equipoId,
  currentLogoUrl,
  teamName,
  onLogoUpdated,
}: TeamLogoUploaderProps) => {
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentLogoUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((word) => word[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast.error("Por favor selecciona una imagen válida");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("La imagen no puede superar 5MB");
      return;
    }

    setUploading(true);

    try {
      // Create a preview
      const objectUrl = URL.createObjectURL(file);
      setPreviewUrl(objectUrl);

      // Generate unique filename
      const fileExt = file.name.split(".").pop();
      const fileName = `${equipoId}/logo-${Date.now()}.${fileExt}`;

      // Upload to Supabase Storage (logos bucket - public)
      const { error: uploadError } = await supabase.storage
        .from("logos")
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("logos")
        .getPublicUrl(fileName);

      const publicUrl = urlData.publicUrl;

      // Update equipo record
      const { error: updateError } = await supabase
        .from("equipos")
        .update({ logo_url: publicUrl })
        .eq("id", equipoId);

      if (updateError) throw updateError;

      setPreviewUrl(publicUrl);
      onLogoUpdated(publicUrl);
      toast.success("Logo del equipo actualizado");
    } catch (error) {
      console.error("Error uploading logo:", error);
      toast.error("Error al subir el logo");
      setPreviewUrl(currentLogoUrl);
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveLogo = async () => {
    setUploading(true);
    try {
      const { error } = await supabase
        .from("equipos")
        .update({ logo_url: null })
        .eq("id", equipoId);

      if (error) throw error;

      setPreviewUrl(null);
      onLogoUpdated(null);
      toast.success("Logo eliminado");
    } catch (error) {
      console.error("Error removing logo:", error);
      toast.error("Error al eliminar el logo");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative group">
        <Avatar className="h-32 w-32 border-4 border-primary/20 shadow-lg">
          <AvatarImage
            src={previewUrl || undefined}
            alt={teamName}
            className="object-cover"
          />
          <AvatarFallback className="bg-gradient-to-br from-primary to-primary/60 text-white text-3xl font-bold">
            {getInitials(teamName)}
          </AvatarFallback>
        </Avatar>

        {/* Upload overlay */}
        <div
          className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? (
            <Loader2 className="h-8 w-8 text-white animate-spin" />
          ) : (
            <Camera className="h-8 w-8 text-white" />
          )}
        </div>

        {/* Remove button */}
        {previewUrl && !uploading && (
          <button
            onClick={handleRemoveLogo}
            className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 shadow-md hover:bg-destructive/90 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
      />

      <Button
        variant="outline"
        size="sm"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
      >
        {uploading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Subiendo...
          </>
        ) : (
          <>
            <Upload className="mr-2 h-4 w-4" />
            {previewUrl ? "Cambiar Logo" : "Subir Logo"}
          </>
        )}
      </Button>

      <p className="text-xs text-muted-foreground text-center">
        Sube una foto o logo de tu equipo (máx. 5MB)
      </p>
    </div>
  );
};
