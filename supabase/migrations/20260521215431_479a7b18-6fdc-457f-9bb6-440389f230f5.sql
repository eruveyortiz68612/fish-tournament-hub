ALTER TABLE public.capturas
  ADD COLUMN IF NOT EXISTS largo_cm numeric,
  ADD COLUMN IF NOT EXISTS contorno_cm numeric,
  ADD COLUMN IF NOT EXISTS peso_kg numeric,
  ADD COLUMN IF NOT EXISTS hora_captura timestamptz;