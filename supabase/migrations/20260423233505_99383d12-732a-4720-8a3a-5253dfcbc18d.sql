ALTER TABLE public.ingresos
  ADD COLUMN IF NOT EXISTS pendiente_confirmacion boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS confirmado_at timestamptz,
  ADD COLUMN IF NOT EXISTS confirmado_por uuid;