-- Add logo_url column to equipos table for team image/logo
ALTER TABLE public.equipos 
ADD COLUMN logo_url text DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.equipos.logo_url IS 'URL of team logo or photo stored in Supabase Storage';