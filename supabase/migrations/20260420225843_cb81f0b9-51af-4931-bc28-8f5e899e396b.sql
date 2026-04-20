-- 1. Add new columns to participantes (all nullable or with safe defaults)
ALTER TABLE public.participantes
  ADD COLUMN IF NOT EXISTS es_responsable boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fecha_nacimiento date,
  ADD COLUMN IF NOT EXISTS estado_pago text NOT NULL DEFAULT 'PAGADO',
  ADD COLUMN IF NOT EXISTS inscripcion_id uuid,
  ADD COLUMN IF NOT EXISTS agregado_post_inscripcion boolean NOT NULL DEFAULT false;

-- 2. Add participante_id to capturas (nullable for backward compat)
ALTER TABLE public.capturas
  ADD COLUMN IF NOT EXISTS participante_id uuid;

-- 3. Indexes for performance
CREATE INDEX IF NOT EXISTS idx_capturas_participante ON public.capturas(participante_id);
CREATE INDEX IF NOT EXISTS idx_participantes_inscripcion ON public.participantes(inscripcion_id);
CREATE INDEX IF NOT EXISTS idx_participantes_equipo_estado ON public.participantes(equipo_id, estado_pago);

-- 4. Trigger function: when an inscripcion is marked PAGADO, propagate to its participants
CREATE OR REPLACE FUNCTION public.sync_participantes_pago()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.estado_pago = 'PAGADO' AND (OLD.estado_pago IS DISTINCT FROM 'PAGADO') THEN
    UPDATE public.participantes
       SET estado_pago = 'PAGADO'
     WHERE inscripcion_id = NEW.id
       AND estado_pago <> 'PAGADO';
  ELSIF NEW.estado_pago = 'RECHAZADO' AND (OLD.estado_pago IS DISTINCT FROM 'RECHAZADO') THEN
    UPDATE public.participantes
       SET estado_pago = 'RECHAZADO'
     WHERE inscripcion_id = NEW.id
       AND agregado_post_inscripcion = true
       AND estado_pago <> 'PAGADO';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_participantes_pago ON public.inscripciones;
CREATE TRIGGER trg_sync_participantes_pago
AFTER UPDATE OF estado_pago ON public.inscripciones
FOR EACH ROW
EXECUTE FUNCTION public.sync_participantes_pago();

-- 5. Backfill: link existing participants to their team's most recent inscripcion (best-effort, only when null)
UPDATE public.participantes p
   SET inscripcion_id = i.id
  FROM (
    SELECT DISTINCT ON (equipo_id) id, equipo_id
      FROM public.inscripciones
     ORDER BY equipo_id, created_at DESC
  ) i
 WHERE p.equipo_id = i.equipo_id
   AND p.inscripcion_id IS NULL;