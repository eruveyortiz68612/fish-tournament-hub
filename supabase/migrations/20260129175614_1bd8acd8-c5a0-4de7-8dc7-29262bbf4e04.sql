-- Add telefono and email columns to participantes table
ALTER TABLE public.participantes 
ADD COLUMN telefono text,
ADD COLUMN email text;

-- Add comment for documentation
COMMENT ON COLUMN public.participantes.telefono IS 'Teléfono de contacto del participante';
COMMENT ON COLUMN public.participantes.email IS 'Correo electrónico del participante';