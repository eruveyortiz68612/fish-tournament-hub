CREATE OR REPLACE FUNCTION public.get_app_kpis(_desde timestamp with time zone DEFAULT (now() - '7 days'::interval), _torneo_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v jsonb;
  v_version_top text;
  v_torneo uuid;
  v_patron_app text := 'duplicad|repetid|ya fu(e|é) validad|ya validad|ya hab(i|í)a sido validad|no permite subir|no subi(o|ó|eron) video|no subi(o|ó|eron) v(i|í)deo|sin evidencia videogr|no se puede subir';
BEGIN
  IF NOT (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES')) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  v_torneo := coalesce(_torneo_id, public.get_app_kpis_pick_torneo());

  SELECT app_version INTO v_version_top
  FROM public.app_eventos
  WHERE created_at >= _desde AND app_version IS NOT NULL
  ORDER BY created_at DESC LIMIT 1;

  -- Bloque 1: sesiones y errores
  v := jsonb_build_object(
    'desde', _desde,
    'torneo_id', v_torneo,
    'torneo_nombre', (SELECT nombre FROM torneos WHERE id = v_torneo),
    'eventos_total', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde),
    'errores_total', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND nivel IN ('error','critico')),
    'sesiones_total', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND sesion_id IS NOT NULL),
    'sesiones_con_error', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND sesion_id IS NOT NULL AND nivel IN ('error','critico')),
    'sesiones_con_pantalla_rota', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND tipo = 'pantalla_rota'),
    'usuarios_afectados', (SELECT count(DISTINCT user_id) FROM app_eventos WHERE created_at >= _desde AND nivel IN ('error','critico') AND user_id IS NOT NULL)
  );

  -- Bloque 2: subidas y versiones
  v := v || jsonb_build_object(
    'subidas_ok', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'upload_exito'),
    'subidas_primer_intento', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'upload_exito' AND coalesce((detalle->>'intento')::int, 1) = 1),
    'subidas_fallidas', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'upload_error'),
    'subidas_reintento', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'upload_reintento'),
    'upload_ms_promedio', (SELECT round(avg(duracion_ms)) FROM app_eventos WHERE created_at >= _desde AND tipo = 'upload_exito' AND duracion_ms IS NOT NULL),
    'versiones', (
      SELECT coalesce(jsonb_object_agg(v2, c), '{}'::jsonb) FROM (
        SELECT coalesce(app_version, 'desconocida') AS v2, count(DISTINCT coalesce(user_id::text, sesion_id)) AS c
        FROM app_eventos WHERE created_at >= _desde GROUP BY 1 ORDER BY 2 DESC LIMIT 12
      ) t
    ),
    'version_actual', v_version_top,
    'usuarios_version_actual', (
      SELECT count(DISTINCT coalesce(user_id::text, sesion_id)) FROM app_eventos
      WHERE created_at >= _desde AND app_version = v_version_top
    ),
    'usuarios_activos', (
      SELECT count(DISTINCT coalesce(user_id::text, sesion_id)) FROM app_eventos WHERE created_at >= _desde
    ),
    'avisos_version_vieja', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'version_desactualizada'),
    'usuarios_desactualizados', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'user_id', u.user_id,
               'nombre', coalesce(p.nombre, 'Sin nombre'),
               'email', p.email,
               'telefono', p.telefono,
               'equipo', (SELECT e.nombre FROM participantes pa JOIN equipos e ON e.id = pa.equipo_id
                          WHERE pa.user_id = u.user_id ORDER BY pa.created_at DESC LIMIT 1),
               'version', u.app_version,
               'ultima_vez', u.ultima_vez
             ) ORDER BY u.ultima_vez DESC), '[]'::jsonb)
      FROM (
        SELECT DISTINCT ON (e.user_id) e.user_id, e.app_version, e.created_at AS ultima_vez
        FROM app_eventos e
        WHERE e.created_at >= _desde AND e.user_id IS NOT NULL AND e.app_version IS NOT NULL
        ORDER BY e.user_id, e.created_at DESC
      ) u
      LEFT JOIN profiles p ON p.user_id = u.user_id
      WHERE v_version_top IS NOT NULL AND u.app_version IS DISTINCT FROM v_version_top
    )
  );

  -- Bloque 3: rendimiento, áreas e incidentes
  v := v || jsonb_build_object(
    'carga_inicial_p50', (SELECT round(percentile_cont(0.5) WITHIN GROUP (ORDER BY duracion_ms)) FROM app_eventos WHERE created_at >= _desde AND tipo = 'carga_inicial' AND duracion_ms IS NOT NULL),
    'carga_inicial_p95', (SELECT round(percentile_cont(0.95) WITHIN GROUP (ORDER BY duracion_ms)) FROM app_eventos WHERE created_at >= _desde AND tipo = 'carga_inicial' AND duracion_ms IS NOT NULL),
    'pantallas', (
      SELECT coalesce(jsonb_object_agg(p, ms), '{}'::jsonb) FROM (
        SELECT coalesce(detalle->>'pantalla_nombre', pantalla, 'otra') AS p,
               round(percentile_cont(0.5) WITHIN GROUP (ORDER BY duracion_ms)) AS ms
        FROM app_eventos
        WHERE created_at >= _desde AND tipo = 'pantalla_carga' AND duracion_ms IS NOT NULL
        GROUP BY 1 ORDER BY 2 DESC LIMIT 10
      ) t
    ),
    'api_total', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo IN ('api_ok','api_error')),
    'api_error', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'api_error'),
    'api_lentas', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo IN ('api_ok','api_error') AND duracion_ms > 3000),
    'api_ms_p50', (SELECT round(percentile_cont(0.5) WITHIN GROUP (ORDER BY duracion_ms)) FROM app_eventos WHERE created_at >= _desde AND tipo IN ('api_ok','api_error') AND duracion_ms IS NOT NULL),
    'api_ms_p95', (SELECT round(percentile_cont(0.95) WITHIN GROUP (ORDER BY duracion_ms)) FROM app_eventos WHERE created_at >= _desde AND tipo IN ('api_ok','api_error') AND duracion_ms IS NOT NULL),
    'errores_por_area', (
      SELECT coalesce(jsonb_object_agg(a, c), '{}'::jsonb) FROM (
        SELECT area AS a, count(*) AS c FROM app_eventos
        WHERE created_at >= _desde AND nivel IN ('error','critico') GROUP BY 1
      ) t
    ),
    'incidentes_por_area', (
      SELECT coalesce(jsonb_object_agg(a, c), '{}'::jsonb) FROM (
        SELECT area AS a, count(*) AS c FROM app_incidentes
        WHERE estado IN ('NUEVO','EN_REVISION') GROUP BY 1
      ) t
    ),
    'perdidas_senal', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'conexion_perdida'),
    'sesiones_instalada', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'sesion_inicio' AND detalle->>'standalone' = 'true'),
    'sesiones_navegador', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'sesion_inicio' AND coalesce(detalle->>'standalone','false') <> 'true'),
    'pagos_intento', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'pago_intento'),
    'pagos_error', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'pago_error'),
    'inscripcion_inicio', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND tipo = 'inscripcion_inicio'),
    'inscripcion_exito', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND tipo = 'inscripcion_exito'),
    'inscripcion_error', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'inscripcion_error'),
    'incidentes_nuevos', (SELECT count(*) FROM app_incidentes WHERE estado = 'NUEVO'),
    'incidentes_revision', (SELECT count(*) FROM app_incidentes WHERE estado = 'EN_REVISION'),
    'incidentes_resueltos', (SELECT count(*) FROM app_incidentes WHERE estado = 'RESUELTO'),
    'incidentes_reaparecidos', (SELECT count(*) FROM app_incidentes WHERE reaparecido AND estado <> 'RESUELTO')
  );

  -- Bloque 4: capturas y validación del torneo
  v := v || jsonb_build_object(
    'capturas_total', (SELECT count(*) FROM capturas WHERE torneo_id = v_torneo),
    'capturas_total_liberacion', (SELECT count(*) FROM capturas WHERE torneo_id = v_torneo AND tipo = 'LIBERACION'),
    'capturas_sin_media', (
      SELECT count(*) FROM capturas c
      WHERE c.torneo_id = v_torneo AND c.tipo = 'LIBERACION'
        AND c.media_url IS NULL
        AND NOT EXISTS (SELECT 1 FROM captura_media m WHERE m.captura_id = c.id)
    ),
    'capturas_sin_media_rechazadas', (
      SELECT count(*) FROM capturas c
      WHERE c.torneo_id = v_torneo AND c.tipo = 'LIBERACION' AND c.estado = 'RECHAZADO'
        AND c.media_url IS NULL
        AND NOT EXISTS (SELECT 1 FROM captura_media m WHERE m.captura_id = c.id)
    ),
    'capturas_sin_media_validas', (
      SELECT count(*) FROM capturas c
      WHERE c.torneo_id = v_torneo AND c.tipo = 'LIBERACION' AND c.estado <> 'RECHAZADO'
        AND c.media_url IS NULL
        AND NOT EXISTS (SELECT 1 FROM captura_media m WHERE m.captura_id = c.id)
    ),
    'capturas_rechazadas', (SELECT count(*) FROM capturas WHERE torneo_id = v_torneo AND estado = 'RECHAZADO'),
    'capturas_rechazadas_app', (
      SELECT count(*) FROM capturas
      WHERE torneo_id = v_torneo AND estado = 'RECHAZADO'
        AND coalesce(motivo_rechazo,'') ~* v_patron_app
    ),
    'capturas_rechazadas_reglamento', (
      SELECT count(*) FROM capturas
      WHERE torneo_id = v_torneo AND estado = 'RECHAZADO'
        AND coalesce(motivo_rechazo,'') !~* v_patron_app
    ),
    -- Base: TODAS las liberaciones del torneo que tienen al menos un archivo, sin importar estado
    'capturas_juez_base', (
      SELECT count(*) FROM capturas c
      WHERE c.torneo_id = v_torneo AND c.tipo = 'LIBERACION'
        AND (c.media_url IS NOT NULL OR EXISTS (SELECT 1 FROM captura_media m WHERE m.captura_id = c.id))
    ),
    -- Cuenta solo las liberaciones cuyos archivos fueron subidos EN SU TOTALIDAD por el juez
    -- (un video complementario del juez sobre una captura del equipo NO cuenta)
    'capturas_juez', (
      SELECT count(*) FROM capturas c
      WHERE c.torneo_id = v_torneo AND c.tipo = 'LIBERACION'
        AND c.juez_id IS NOT NULL
        AND (c.media_url IS NOT NULL OR EXISTS (SELECT 1 FROM captura_media m WHERE m.captura_id = c.id))
        AND NOT EXISTS (
          SELECT 1 FROM (
            SELECT c.media_url AS ruta WHERE c.media_url IS NOT NULL
            UNION ALL
            SELECT m.media_url FROM captura_media m WHERE m.captura_id = c.id AND m.media_url IS NOT NULL
          ) rutas
          WHERE split_part(rutas.ruta, '/', 1) <> c.juez_id::text
        )
    ),
    'validacion_min_promedio', (
      SELECT round(avg(EXTRACT(EPOCH FROM (updated_at - created_at)) / 60)::numeric, 1)
      FROM capturas WHERE torneo_id = v_torneo AND estado IN ('PUBLICADO','VALIDADO','RECHAZADO')
    ),
    'validadas_bajo_30min', (
      SELECT count(*) FROM capturas
      WHERE torneo_id = v_torneo AND estado IN ('PUBLICADO','VALIDADO','RECHAZADO')
        AND (updated_at - created_at) <= interval '30 minutes'
    ),
    'validadas_total', (SELECT count(*) FROM capturas WHERE torneo_id = v_torneo AND estado IN ('PUBLICADO','VALIDADO','RECHAZADO'))
  );

  RETURN v;
END;
$function$;

GRANT INSERT ON public.audit_log TO authenticated;

CREATE POLICY "El personal puede anotar en la bitácora"
ON public.audit_log
FOR INSERT
TO authenticated
WITH CHECK (public.is_staff(auth.uid()));