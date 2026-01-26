import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { ImageOff } from "lucide-react";

interface SignedImageProps {
  path: string | null;
  bucket: string;
  alt: string;
  className?: string;
  onClick?: () => void;
  onSignedUrlReady?: (url: string) => void;
}

export const SignedImage = ({ 
  path, 
  bucket, 
  alt, 
  className = "", 
  onClick,
  onSignedUrlReady 
}: SignedImageProps) => {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }

    const getSignedUrl = async () => {
      try {
        setLoading(true);
        setError(false);

        // Extract just the file path from the full URL if needed
        let filePath = path;
        
        // Handle various URL formats
        if (path.includes('/storage/v1/object/public/')) {
          const parts = path.split('/storage/v1/object/public/');
          filePath = parts[1]?.split('/').slice(1).join('/') || path;
        } else if (path.includes('/storage/v1/object/sign/')) {
          const parts = path.split('/storage/v1/object/sign/');
          filePath = parts[1]?.split('/').slice(1).join('/') || path;
        } else if (path.includes(`/${bucket}/`)) {
          const parts = path.split(`/${bucket}/`);
          filePath = parts[1] || path;
        }

        // If it's already a signed URL or external URL, use it directly
        if (path.startsWith('http') && path.includes('token=')) {
          setSignedUrl(path);
          onSignedUrlReady?.(path);
          setLoading(false);
          return;
        }

        const { data, error: signError } = await supabase.storage
          .from(bucket)
          .createSignedUrl(filePath, 3600); // 1 hour expiry

        if (signError) {
          console.error('Error creating signed URL:', signError);
          setError(true);
          setLoading(false);
          return;
        }

        setSignedUrl(data.signedUrl);
        onSignedUrlReady?.(data.signedUrl);
      } catch (err) {
        console.error('Error generating signed URL:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    getSignedUrl();
  }, [path, bucket, onSignedUrlReady]);

  if (!path) {
    return null;
  }

  if (loading) {
    return <Skeleton className={`w-full h-48 ${className}`} />;
  }

  if (error || !signedUrl) {
    return (
      <div className={`flex items-center justify-center bg-muted rounded-lg h-48 ${className}`}>
        <div className="text-center text-muted-foreground">
          <ImageOff className="h-8 w-8 mx-auto mb-2" />
          <p className="text-sm">No se pudo cargar la imagen</p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={signedUrl}
      alt={alt}
      className={className}
      onClick={onClick}
      onError={() => setError(true)}
    />
  );
};
