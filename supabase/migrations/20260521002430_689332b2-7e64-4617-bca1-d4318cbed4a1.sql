
ALTER TABLE public.equipos
  ADD COLUMN IF NOT EXISTS embarcacion text,
  ADD COLUMN IF NOT EXISTS permiso_num_extraido text,
  ADD COLUMN IF NOT EXISTS permiso_extraccion_status text;
