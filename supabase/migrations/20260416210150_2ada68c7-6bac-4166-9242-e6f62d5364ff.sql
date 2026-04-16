-- Garantizar una sola inscripción PAGADA por equipo por torneo
CREATE UNIQUE INDEX IF NOT EXISTS uniq_inscripcion_pagada_por_equipo_torneo
ON public.inscripciones (equipo_id, torneo_id)
WHERE estado_pago = 'PAGADO';