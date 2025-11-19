-- Add column for fishing permit photo to equipos table
ALTER TABLE public.equipos
ADD COLUMN permiso_foto_url TEXT;

-- Create storage bucket for fishing permits if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('permisos', 'permisos', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for permisos bucket
CREATE POLICY "Authenticated users can upload permits"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'permisos');

CREATE POLICY "Authenticated users can view permits"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'permisos');

CREATE POLICY "Authenticated users can update their permits"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'permisos');

CREATE POLICY "Authenticated users can delete their permits"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'permisos');