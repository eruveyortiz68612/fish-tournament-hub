
CREATE OR REPLACE FUNCTION public.get_pollas_inscritos(p_torneo_id uuid)
RETURNS TABLE(
  polla_id uuid,
  aporte integer,
  equipo_id uuid,
  equipo_nombre text,
  equipo_capitan text,
  equipo_logo_url text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    ip.polla_id,
    ip.aporte,
    e.id AS equipo_id,
    e.nombre AS equipo_nombre,
    e.capitan AS equipo_capitan,
    e.logo_url AS equipo_logo_url
  FROM public.inscripcion_pollas ip
  JOIN public.inscripciones i ON i.id = ip.inscripcion_id
  JOIN public.equipos e ON e.id = i.equipo_id
  WHERE ip.estado = 'activa'
    AND i.estado_pago = 'PAGADO'
    AND i.torneo_id = p_torneo_id
    AND auth.uid() IS NOT NULL;
$$;

GRANT EXECUTE ON FUNCTION public.get_pollas_inscritos(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_pollas_participantes(p_torneo_id uuid)
RETURNS TABLE(
  id uuid,
  nombre text,
  equipo_id uuid
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT p.id, p.nombre, p.equipo_id
  FROM public.participantes p
  JOIN public.inscripciones i ON i.equipo_id = p.equipo_id
  WHERE i.estado_pago = 'PAGADO'
    AND i.torneo_id = p_torneo_id
    AND auth.uid() IS NOT NULL;
$$;

GRANT EXECUTE ON FUNCTION public.get_pollas_participantes(uuid) TO authenticated;
