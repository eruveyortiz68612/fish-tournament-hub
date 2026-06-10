
CREATE OR REPLACE FUNCTION public.get_torneo_equipos_inscritos(p_torneo_id uuid)
RETURNS TABLE(id uuid, nombre text, capitan text, logo_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT e.id, e.nombre, e.capitan, e.logo_url
  FROM public.equipos e
  JOIN public.inscripciones i ON i.equipo_id = e.id
  WHERE i.torneo_id = p_torneo_id
    AND i.estado_pago = 'PAGADO';
$$;

GRANT EXECUTE ON FUNCTION public.get_torneo_equipos_inscritos(uuid) TO anon, authenticated;
