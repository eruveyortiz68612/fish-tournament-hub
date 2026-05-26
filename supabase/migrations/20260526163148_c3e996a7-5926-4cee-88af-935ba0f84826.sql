ALTER TABLE public.torneos ADD COLUMN IF NOT EXISTS fecha_inicio date;

-- Backfill: si ya hay fecha_fin, asumir torneo de 2 días => fecha_inicio = fecha_fin - 1
UPDATE public.torneos
   SET fecha_inicio = fecha_fin - INTERVAL '1 day'
 WHERE fecha_inicio IS NULL AND fecha_fin IS NOT NULL;