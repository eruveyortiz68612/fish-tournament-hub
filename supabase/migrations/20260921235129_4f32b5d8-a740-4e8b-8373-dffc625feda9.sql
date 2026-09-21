DROP FUNCTION IF EXISTS public.get_torneo_stats(uuid);

CREATE FUNCTION public.get_torneo_stats(_torneo_id uuid)
 RETURNS TABLE(equipos_inscritos bigint, participantes_inscritos bigint, capturas_totales bigint, capturas_pendientes bigint, capturas_validadas bigint, marlins_liberados bigint, marlins_bascula bigint, pez_vela_liberados bigint, dorados bigint, atunes bigint, wahoos bigint, marlins_liberados_tag bigint, pez_vela_liberados_tag bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH c AS (
    SELECT
      tipo,
      coalesce(tag, false) AS tag,
      lower(translate(coalesce(especie,''), 'áéíóúÁÉÍÓÚñÑ', 'aeiouAEIOUnN')) AS esp
    FROM public.capturas
    WHERE torneo_id = _torneo_id AND estado <> 'RECHAZADO'
  )
  SELECT
    (SELECT COUNT(DISTINCT equipo_id) FROM public.inscripciones
      WHERE torneo_id = _torneo_id AND estado_pago = 'PAGADO') AS equipos_inscritos,
    (SELECT COUNT(DISTINCT p.id)
       FROM public.participantes p
       JOIN public.inscripciones i ON i.equipo_id = p.equipo_id
      WHERE i.torneo_id = _torneo_id
        AND i.estado_pago = 'PAGADO'
        AND p.es_responsable = false) AS participantes_inscritos,
    (SELECT COUNT(*) FROM c) AS capturas_totales,
    (SELECT COUNT(*) FROM public.capturas
      WHERE torneo_id = _torneo_id AND estado IN ('REPORTADO', 'EN_BASCULA', 'PENDIENTE_PUBLICACION')) AS capturas_pendientes,
    (SELECT COUNT(*) FROM public.capturas
      WHERE torneo_id = _torneo_id AND estado IN ('VALIDADO', 'PUBLICADO')) AS capturas_validadas,
    (SELECT COUNT(*) FROM c WHERE tipo = 'LIBERACION' AND (esp LIKE '%marlin%' OR esp LIKE '%blue marlin%')) AS marlins_liberados,
    (SELECT COUNT(*) FROM c WHERE tipo = 'PESAJE' AND (esp LIKE '%marlin%' OR esp LIKE '%blue marlin%')) AS marlins_bascula,
    (SELECT COUNT(*) FROM c WHERE tipo = 'LIBERACION' AND (esp LIKE '%pez vela%' OR esp LIKE '%sailfish%')) AS pez_vela_liberados,
    (SELECT COUNT(*) FROM c WHERE esp LIKE '%dorado%' OR esp LIKE '%mahi%') AS dorados,
    (SELECT COUNT(*) FROM c WHERE esp LIKE '%atun%' OR esp LIKE '%tuna%' OR esp LIKE '%yellowfin%') AS atunes,
    (SELECT COUNT(*) FROM c WHERE esp LIKE '%wahoo%' OR esp LIKE '%peto%') AS wahoos,
    (SELECT COUNT(*) FROM c WHERE tag AND tipo = 'LIBERACION' AND (esp LIKE '%marlin%' OR esp LIKE '%blue marlin%')) AS marlins_liberados_tag,
    (SELECT COUNT(*) FROM c WHERE tag AND tipo = 'LIBERACION' AND (esp LIKE '%pez vela%' OR esp LIKE '%sailfish%')) AS pez_vela_liberados_tag;
$function$;

GRANT EXECUTE ON FUNCTION public.get_torneo_stats(uuid) TO anon, authenticated, service_role;