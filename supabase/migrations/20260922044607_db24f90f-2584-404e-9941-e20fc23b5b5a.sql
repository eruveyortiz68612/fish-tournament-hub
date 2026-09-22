CREATE OR REPLACE FUNCTION public.get_app_kpis_pick_torneo()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT t.id FROM public.torneos t
  LEFT JOIN LATERAL (
    SELECT max(c.created_at) AS ult FROM public.capturas c WHERE c.torneo_id = t.id
  ) c ON true
  WHERE t.activo IS TRUE AND t.es_prueba IS FALSE
  ORDER BY c.ult DESC NULLS LAST, t.created_at DESC
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.get_app_kpis_pick_torneo() FROM PUBLIC, anon;