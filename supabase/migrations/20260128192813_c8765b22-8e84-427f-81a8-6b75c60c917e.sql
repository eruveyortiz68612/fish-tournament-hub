-- Add comprobante_url column to inscripcion_pollas for storing payment proof
ALTER TABLE public.inscripcion_pollas 
ADD COLUMN IF NOT EXISTS comprobante_url TEXT;

-- Add motivo_rechazo column for rejection reasons
ALTER TABLE public.inscripcion_pollas 
ADD COLUMN IF NOT EXISTS motivo_rechazo TEXT;