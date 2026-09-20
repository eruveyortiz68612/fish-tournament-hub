CREATE OR REPLACE FUNCTION public.get_leaderboard_equipos(p_torneo_id uuid)
RETURNS TABLE(id uuid, nombre text, capitan text, logo_url text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT e.id, e.nombre, e.capitan, e.logo_url
  FROM public.equipos e
  JOIN public.inscripciones i ON i.equipo_id = e.id
  WHERE i.torneo_id = p_torneo_id
  UNION
  SELECT DISTINCT e.id, e.nombre, e.capitan, e.logo_url
  FROM public.equipos e
  JOIN public.capturas c ON c.equipo_id = e.id
  WHERE c.torneo_id = p_torneo_id
    AND c.estado = 'PUBLICADO'::estado_captura;
$$;

GRANT EXECUTE ON FUNCTION public.get_leaderboard_equipos(uuid) TO anon, authenticated, service_role;