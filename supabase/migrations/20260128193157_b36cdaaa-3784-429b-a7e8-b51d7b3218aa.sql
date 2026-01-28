-- Add motivo_rechazo column to inscripciones table
ALTER TABLE public.inscripciones ADD COLUMN IF NOT EXISTS motivo_rechazo text;