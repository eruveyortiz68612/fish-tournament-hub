-- Fusionar los dos equipos JUNIOR de la familia Diaz en uno solo bajo poncho2000@hotmail.com

-- 1. Mover el hijo Eugenio al equipo bueno y limpiar su user_id mal asignado
UPDATE public.participantes
SET equipo_id = '388f3dd4-3408-4e7a-8427-2c9507ad788a',
    es_responsable = false,
    user_id = NULL
WHERE id = '70379b44-b494-49ca-aa51-09f634defced';

-- 2. Mover la inscripción del equipo viejo al equipo bueno como inscripción extra
UPDATE public.inscripciones
SET equipo_id = '388f3dd4-3408-4e7a-8427-2c9507ad788a',
    agregado_post_inscripcion = true
WHERE id = 'd1446f47-170f-4ceb-9e2e-5079c7032952';

-- 3. Borrar el participante adulto duplicado del equipo viejo (sin user_id)
DELETE FROM public.participantes
WHERE id = '9f0301ce-b78c-4e43-8b67-9309779241ca';

-- 4. Borrar el equipo viejo (ya sin participantes)
DELETE FROM public.equipos
WHERE id = '6b717e0b-ece1-4352-af90-d3fb5be1f700';