CREATE OR REPLACE FUNCTION public.get_torneo_stats(_torneo_id uuid)
RETURNS TABLE (
  equipos_inscritos bigint,
  capturas_totales bigint,
  capturas_pendientes bigint,
  capturas_validadas bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (SELECT COUNT(DISTINCT equipo_id) FROM public.inscripciones
      WHERE torneo_id = _torneo_id AND estado_pago = 'PAGADO') AS equipos_inscritos,
    (SELECT COUNT(*) FROM public.capturas
      WHERE torneo_id = _torneo_id) AS capturas_totales,
    (SELECT COUNT(*) FROM public.capturas
      WHERE torneo_id = _torneo_id AND estado IN ('REPORTADO', 'EN_BASCULA')) AS capturas_pendientes,
    (SELECT COUNT(*) FROM public.capturas
      WHERE torneo_id = _torneo_id AND estado IN ('VALIDADO', 'PUBLICADO')) AS capturas_validadas;
$$;

GRANT EXECUTE ON FUNCTION public.get_torneo_stats(uuid) TO anon, authenticated;