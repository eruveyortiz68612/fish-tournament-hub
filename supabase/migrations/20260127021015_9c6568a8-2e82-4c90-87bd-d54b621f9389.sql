-- Create table for multiple media files per capture with metadata
CREATE TABLE public.captura_media (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    captura_id UUID NOT NULL REFERENCES public.capturas(id) ON DELETE CASCADE,
    media_url TEXT NOT NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
    original_filename TEXT,
    file_size_bytes BIGINT,
    original_date TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for efficient lookups
CREATE INDEX idx_captura_media_captura_id ON public.captura_media(captura_id);

-- Enable RLS
ALTER TABLE public.captura_media ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Same access rules as capturas
CREATE POLICY "Authenticated users can insert captura_media"
ON public.captura_media
FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 FROM capturas c
        JOIN torneos t ON t.id = c.torneo_id
        WHERE c.id = captura_media.captura_id
        AND t.finalizado = false
        AND t.cerrado_capturas = false
    )
);

CREATE POLICY "Judges can view all captura_media"
ON public.captura_media
FOR SELECT
USING (
    has_role(auth.uid(), 'JUEZ'::app_role) OR
    has_role(auth.uid(), 'OPERACIONES'::app_role) OR
    has_role(auth.uid(), 'ADMIN'::app_role)
);

CREATE POLICY "Published capturas media viewable by everyone"
ON public.captura_media
FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM capturas c
        WHERE c.id = captura_media.captura_id
        AND (c.estado = 'PUBLICADO'::estado_captura OR auth.uid() IS NOT NULL)
    )
);

CREATE POLICY "Judges can delete captura_media"
ON public.captura_media
FOR DELETE
USING (
    has_role(auth.uid(), 'JUEZ'::app_role) OR
    has_role(auth.uid(), 'OPERACIONES'::app_role) OR
    has_role(auth.uid(), 'ADMIN'::app_role)
);

-- Add comment for documentation
COMMENT ON TABLE public.captura_media IS 'Stores multiple media files (photos/videos) for each catch with original metadata';
COMMENT ON COLUMN public.captura_media.original_date IS 'The original creation date/time extracted from file metadata (EXIF/video metadata)';