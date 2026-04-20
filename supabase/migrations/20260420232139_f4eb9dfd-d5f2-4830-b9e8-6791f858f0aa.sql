
-- 1) Agregar columna para distinguir inscripción original vs extras
ALTER TABLE public.inscripciones
  ADD COLUMN IF NOT EXISTS agregado_post_inscripcion boolean NOT NULL DEFAULT false;

-- 2) Eliminar el UNIQUE constraint que bloquea agregar hijos después
ALTER TABLE public.inscripciones
  DROP CONSTRAINT IF EXISTS inscripciones_equipo_id_torneo_id_key;

-- 3) Crear índice único parcial: solo UNA inscripción original por equipo+torneo
--    Las inscripciones extras (agregado_post_inscripcion = true) no están restringidas
CREATE UNIQUE INDEX IF NOT EXISTS inscripciones_equipo_torneo_original_uniq
  ON public.inscripciones (equipo_id, torneo_id)
  WHERE agregado_post_inscripcion = false;
