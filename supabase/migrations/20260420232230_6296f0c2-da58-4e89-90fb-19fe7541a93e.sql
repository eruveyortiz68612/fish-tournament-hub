
DROP INDEX IF EXISTS public.uniq_inscripcion_pagada_por_equipo_torneo;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_inscripcion_pagada_original_por_equipo_torneo
  ON public.inscripciones (equipo_id, torneo_id)
  WHERE estado_pago = 'PAGADO' AND agregado_post_inscripcion = false;
