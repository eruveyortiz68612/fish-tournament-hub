
ALTER TABLE public.app_eventos ADD COLUMN IF NOT EXISTS area text NOT NULL DEFAULT 'tecnico';
ALTER TABLE public.app_incidentes ADD COLUMN IF NOT EXISTS area text NOT NULL DEFAULT 'tecnico';
CREATE INDEX IF NOT EXISTS idx_app_eventos_area ON public.app_eventos (area, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_app_incidentes_area ON public.app_incidentes (area, ultima_vez DESC);

CREATE OR REPLACE FUNCTION public.registrar_evento_app(
  _tipo text,
  _nivel text DEFAULT 'info',
  _pantalla text DEFAULT NULL,
  _mensaje text DEFAULT NULL,
  _detalle jsonb DEFAULT '{}'::jsonb,
  _app_version text DEFAULT NULL,
  _user_agent text DEFAULT NULL,
  _plataforma text DEFAULT NULL,
  _conexion text DEFAULT NULL,
  _duracion_ms integer DEFAULT NULL,
  _sesion_id text DEFAULT NULL,
  _equipo_id uuid DEFAULT NULL,
  _ocurrido_en timestamp with time zone DEFAULT NULL,
  _area text DEFAULT 'tecnico'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_incidente uuid;
  v_huella text;
  v_titulo text;
  v_evento uuid;
  v_area text := coalesce(nullif(_area, ''), 'tecnico');
  v_ts timestamp with time zone := coalesce(_ocurrido_en, now());
BEGIN
  IF _nivel IN ('error', 'critico') THEN
    v_huella := md5(_tipo || '|' || coalesce(_pantalla, '') || '|' ||
      left(regexp_replace(coalesce(_mensaje, ''), '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d+', '#', 'g'), 200));
    v_titulo := left(coalesce(nullif(_mensaje, ''), _tipo), 180);

    INSERT INTO public.app_incidentes AS ai
      (huella, tipo, nivel, titulo, pantalla, mensaje, detalle_ejemplo, area,
       ocurrencias, usuarios_afectados, primera_vez, ultima_vez)
    VALUES
      (v_huella, _tipo, _nivel, v_titulo, _pantalla, _mensaje, coalesce(_detalle, '{}'::jsonb), v_area,
       1, 1, v_ts, v_ts)
    ON CONFLICT (huella) DO UPDATE
      SET ocurrencias = ai.ocurrencias + 1,
          ultima_vez = GREATEST(ai.ultima_vez, v_ts),
          nivel = _nivel,
          area = v_area,
          detalle_ejemplo = coalesce(_detalle, ai.detalle_ejemplo),
          reaparecido = CASE WHEN ai.estado = 'RESUELTO' THEN true ELSE ai.reaparecido END,
          estado = CASE WHEN ai.estado = 'RESUELTO' THEN 'NUEVO' ELSE ai.estado END
    RETURNING ai.id INTO v_incidente;
  END IF;

  INSERT INTO public.app_eventos
    (user_id, equipo_id, sesion_id, tipo, nivel, pantalla, mensaje, detalle,
     app_version, user_agent, plataforma, conexion, duracion_ms, incidente_id, area, created_at)
  VALUES
    (v_user, _equipo_id, _sesion_id, _tipo, _nivel, _pantalla, _mensaje, coalesce(_detalle, '{}'::jsonb),
     _app_version, _user_agent, _plataforma, _conexion, _duracion_ms, v_incidente, v_area, v_ts)
  RETURNING id INTO v_evento;

  IF v_incidente IS NOT NULL THEN
    UPDATE public.app_incidentes
      SET usuarios_afectados = (
        SELECT count(DISTINCT coalesce(user_id::text, sesion_id))
        FROM public.app_eventos WHERE incidente_id = v_incidente
      )
    WHERE id = v_incidente;
  END IF;

  RETURN v_evento;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.registrar_evento_app(text, text, text, text, jsonb, text, text, text, text, integer, text, uuid, timestamp with time zone, text) TO anon, authenticated, service_role;

-- Revisor de datos: crea incidentes de dinero e inscripciones que nadie reportó
CREATE OR REPLACE FUNCTION public.detectar_incidentes_datos()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  r record;
  v_creados int := 0;
  v_reglas jsonb := '[]'::jsonb;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES')) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  FOR r IN
    -- Ingresos con tarjeta sin verificar contra la pasarela
    SELECT 'dinero' AS area, 'pago_sin_verificar' AS tipo,
           'Pagos con tarjeta sin verificar contra la pasarela' AS titulo,
           count(*) AS n, jsonb_build_object('monto_total', sum(monto), 'ids', jsonb_agg(id)) AS det
    FROM public.ingresos
    WHERE stripe_payment_intent_id IS NOT NULL AND coalesce(stripe_verified, false) = false
    HAVING count(*) > 0

    UNION ALL
    -- Pagos pendientes de confirmación con más de 2 días
    SELECT 'dinero', 'ingreso_pendiente_confirmacion',
           'Ingresos pendientes de confirmar con más de 2 días',
           count(*), jsonb_build_object('monto_total', sum(monto), 'ids', jsonb_agg(id))
    FROM public.ingresos
    WHERE pendiente_confirmacion = true AND created_at < now() - interval '2 days'
    HAVING count(*) > 0

    UNION ALL
    -- Depósitos al banco atorados
    SELECT 'dinero', 'payout_atorado',
           'Depósitos al banco fallidos o cancelados',
           count(*), jsonb_build_object('monto_total', sum(monto), 'ids', jsonb_agg(id))
    FROM public.ingresos
    WHERE stripe_payout_status IN ('failed', 'canceled')
    HAVING count(*) > 0

    UNION ALL
    -- Transferencias SPEI con error
    SELECT 'dinero', 'spei_error',
           'Transferencias al banco con error',
           count(*), jsonb_build_object('monto_total', sum(monto), 'ids', jsonb_agg(id))
    FROM public.transferencias_spei
    WHERE estado IN ('ERROR', 'FALLIDA', 'RECHAZADA')
    HAVING count(*) > 0

    UNION ALL
    -- Reembolsos fallidos
    SELECT 'dinero', 'reembolso_fallido',
           'Reembolsos que no se completaron',
           count(*), jsonb_build_object('monto_total', sum(monto), 'ids', jsonb_agg(id))
    FROM public.reembolsos_log
    WHERE status NOT IN ('succeeded', 'pending')
    HAVING count(*) > 0

    UNION ALL
    -- Correos que no llegaron
    SELECT 'dinero', 'correo_fallido',
           'Correos rebotados o bloqueados en los últimos 7 días',
           count(*), jsonb_build_object('destinatarios', jsonb_agg(DISTINCT recipient_email))
    FROM public.email_send_log
    WHERE status NOT IN ('sent', 'delivered', 'queued') AND created_at > now() - interval '7 days'
    HAVING count(*) > 0

    UNION ALL
    -- Inscripciones por transferencia en revisión con más de 24 horas
    SELECT 'inscripcion', 'inscripcion_en_revision_lenta',
           'Pagos por transferencia en revisión con más de 24 horas',
           count(*), jsonb_build_object('monto_total', sum(total), 'ids', jsonb_agg(id))
    FROM public.inscripciones
    WHERE estado_pago = 'EN_REVISION' AND created_at < now() - interval '24 hours'
    HAVING count(*) > 0

    UNION ALL
    -- Inscripciones con tarjeta que nunca se completaron
    SELECT 'inscripcion', 'inscripcion_pago_no_completado',
           'Inscripciones con tarjeta que quedaron sin pagar',
           count(*), jsonb_build_object('monto_total', sum(total), 'ids', jsonb_agg(id))
    FROM public.inscripciones
    WHERE estado_pago = 'PENDIENTE_PAGO' AND created_at < now() - interval '2 hours'
    HAVING count(*) > 0

    UNION ALL
    -- Inscripción pagada sin integrantes registrados
    SELECT 'inscripcion', 'inscripcion_sin_participantes',
           'Inscripciones pagadas sin integrantes registrados',
           count(*), jsonb_build_object('ids', jsonb_agg(i.id))
    FROM public.inscripciones i
    WHERE i.estado_pago = 'PAGADO'
      AND NOT EXISTS (SELECT 1 FROM public.participantes p WHERE p.equipo_id = i.equipo_id)
    HAVING count(*) > 0

    UNION ALL
    -- Equipos creados sin ninguna inscripción
    SELECT 'inscripcion', 'equipo_sin_inscripcion',
           'Equipos creados que nunca terminaron su inscripción',
           count(*), jsonb_build_object('ids', jsonb_agg(e.id))
    FROM public.equipos e
    WHERE e.created_at < now() - interval '1 day'
      AND NOT EXISTS (SELECT 1 FROM public.inscripciones i WHERE i.equipo_id = e.id)
    HAVING count(*) > 0

    UNION ALL
    -- Capturas que llegaron al juez sin ningún archivo
    SELECT 'captura', 'captura_sin_media',
           'Capturas que llegaron al juez sin foto ni video',
           count(*), jsonb_build_object('ids', jsonb_agg(c.id))
    FROM public.capturas c
    WHERE c.created_at > now() - interval '30 days'
      AND NOT EXISTS (SELECT 1 FROM public.captura_media m WHERE m.captura_id = c.id)
    HAVING count(*) > 0
  LOOP
    INSERT INTO public.app_incidentes AS ai
      (huella, tipo, nivel, titulo, pantalla, mensaje, detalle_ejemplo, area,
       ocurrencias, usuarios_afectados, primera_vez, ultima_vez)
    VALUES
      (md5('revisor|' || r.tipo), r.tipo, 'warn', r.titulo, NULL,
       r.titulo || ': ' || r.n || ' casos', r.det, r.area,
       r.n, 0, now(), now())
    ON CONFLICT (huella) DO UPDATE
      SET ocurrencias = r.n,
          ultima_vez = now(),
          titulo = r.titulo,
          mensaje = r.titulo || ': ' || r.n || ' casos',
          detalle_ejemplo = r.det,
          area = r.area,
          reaparecido = CASE WHEN ai.estado = 'RESUELTO' THEN true ELSE ai.reaparecido END,
          estado = CASE WHEN ai.estado = 'RESUELTO' THEN 'NUEVO' ELSE ai.estado END;

    v_creados := v_creados + 1;
    v_reglas := v_reglas || jsonb_build_object('tipo', r.tipo, 'casos', r.n);
  END LOOP;

  RETURN jsonb_build_object('revisado_en', now(), 'hallazgos', v_creados, 'detalle', v_reglas);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.detectar_incidentes_datos() TO authenticated, service_role;

-- KPIs ampliados
CREATE OR REPLACE FUNCTION public.get_app_kpis(_desde timestamp with time zone DEFAULT (now() - '7 days'::interval))
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v jsonb;
  v_version_top text;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES')) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT app_version INTO v_version_top
  FROM public.app_eventos
  WHERE created_at >= _desde AND app_version IS NOT NULL
  ORDER BY created_at DESC LIMIT 1;

  SELECT jsonb_build_object(
    'desde', _desde,
    'eventos_total', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde),
    'errores_total', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND nivel IN ('error','critico')),
    'sesiones_total', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND sesion_id IS NOT NULL),
    'sesiones_con_error', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND sesion_id IS NOT NULL AND nivel IN ('error','critico')),
    'sesiones_con_pantalla_rota', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND tipo = 'pantalla_rota'),
    'usuarios_afectados', (SELECT count(DISTINCT user_id) FROM app_eventos WHERE created_at >= _desde AND nivel IN ('error','critico') AND user_id IS NOT NULL),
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
    -- Velocidad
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
    -- Operaciones del servidor
    'api_total', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo IN ('api_ok','api_error')),
    'api_error', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'api_error'),
    'api_lentas', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo IN ('api_ok','api_error') AND duracion_ms > 3000),
    'api_ms_p50', (SELECT round(percentile_cont(0.5) WITHIN GROUP (ORDER BY duracion_ms)) FROM app_eventos WHERE created_at >= _desde AND tipo IN ('api_ok','api_error') AND duracion_ms IS NOT NULL),
    'api_ms_p95', (SELECT round(percentile_cont(0.95) WITHIN GROUP (ORDER BY duracion_ms)) FROM app_eventos WHERE created_at >= _desde AND tipo IN ('api_ok','api_error') AND duracion_ms IS NOT NULL),
    -- Errores por área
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
    -- Uso sin señal e instalación
    'perdidas_senal', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'conexion_perdida'),
    'sesiones_instalada', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'sesion_inicio' AND detalle->>'standalone' = 'true'),
    'sesiones_navegador', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'sesion_inicio' AND coalesce(detalle->>'standalone','false') <> 'true'),
    -- Dinero e inscripción (telemetría en vivo)
    'pagos_intento', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'pago_intento'),
    'pagos_error', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'pago_error'),
    'inscripcion_inicio', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND tipo = 'inscripcion_inicio'),
    'inscripcion_exito', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND tipo = 'inscripcion_exito'),
    'inscripcion_error', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'inscripcion_error'),
    'incidentes_nuevos', (SELECT count(*) FROM app_incidentes WHERE estado = 'NUEVO'),
    'incidentes_revision', (SELECT count(*) FROM app_incidentes WHERE estado = 'EN_REVISION'),
    'incidentes_resueltos', (SELECT count(*) FROM app_incidentes WHERE estado = 'RESUELTO'),
    'incidentes_reaparecidos', (SELECT count(*) FROM app_incidentes WHERE reaparecido AND estado <> 'RESUELTO'),
    'capturas_total', (SELECT count(*) FROM capturas WHERE created_at >= _desde),
    'capturas_sin_media', (SELECT count(*) FROM capturas c WHERE c.created_at >= _desde AND NOT EXISTS (SELECT 1 FROM captura_media m WHERE m.captura_id = c.id)),
    'capturas_rechazadas', (SELECT count(*) FROM capturas WHERE created_at >= _desde AND estado = 'RECHAZADO'),
    'validacion_min_promedio', (
      SELECT round(avg(EXTRACT(EPOCH FROM (updated_at - created_at)) / 60)::numeric, 1)
      FROM capturas WHERE created_at >= _desde AND estado IN ('PUBLICADO','VALIDADO','RECHAZADO')
    ),
    'validadas_bajo_30min', (
      SELECT count(*) FROM capturas
      WHERE created_at >= _desde AND estado IN ('PUBLICADO','VALIDADO','RECHAZADO')
        AND (updated_at - created_at) <= interval '30 minutes'
    ),
    'validadas_total', (SELECT count(*) FROM capturas WHERE created_at >= _desde AND estado IN ('PUBLICADO','VALIDADO','RECHAZADO'))
  ) INTO v;

  RETURN v;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_app_kpis(timestamp with time zone) TO authenticated, service_role;

-- Reporte del torneo
CREATE OR REPLACE FUNCTION public.get_reporte_torneo(_torneo_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  t record;
  v jsonb;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES')
          OR public.has_role(auth.uid(), 'FINANZAS')) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT * INTO t FROM public.torneos
  WHERE (_torneo_id IS NOT NULL AND id = _torneo_id)
     OR (_torneo_id IS NULL AND activo = true AND coalesce(es_prueba, false) = false)
  ORDER BY created_at DESC LIMIT 1;

  IF t.id IS NULL THEN
    RETURN jsonb_build_object('error', 'Torneo no encontrado');
  END IF;

  SELECT jsonb_build_object(
    'torneo', jsonb_build_object(
      'id', t.id, 'nombre', t.nombre, 'fechas', t.fechas, 'sede', t.sede,
      'modalidad', t.modalidad, 'finalizado', t.finalizado, 'generado_en', now()
    ),
    'participacion', jsonb_build_object(
      'inscripciones_total', (SELECT count(*) FROM inscripciones WHERE torneo_id = t.id),
      'inscripciones_pagadas', (SELECT count(*) FROM inscripciones WHERE torneo_id = t.id AND estado_pago = 'PAGADO'),
      'inscripciones_rechazadas', (SELECT count(*) FROM inscripciones WHERE torneo_id = t.id AND estado_pago = 'RECHAZADO'),
      'inscripciones_sin_pagar', (SELECT count(*) FROM inscripciones WHERE torneo_id = t.id AND estado_pago = 'PENDIENTE_PAGO'),
      'participantes', (SELECT count(*) FROM participantes p JOIN inscripciones i ON i.id = p.inscripcion_id WHERE i.torneo_id = t.id),
      'equipos_con_captura', (SELECT count(DISTINCT equipo_id) FROM capturas WHERE torneo_id = t.id),
      'metodos_pago', (SELECT coalesce(jsonb_object_agg(m, c), '{}'::jsonb) FROM (
        SELECT metodo_pago AS m, count(*) AS c FROM inscripciones WHERE torneo_id = t.id AND estado_pago = 'PAGADO' GROUP BY 1) x)
    ),
    'capturas', jsonb_build_object(
      'total', (SELECT count(*) FROM capturas WHERE torneo_id = t.id),
      'publicadas', (SELECT count(*) FROM capturas WHERE torneo_id = t.id AND estado = 'PUBLICADO'),
      'rechazadas', (SELECT count(*) FROM capturas WHERE torneo_id = t.id AND estado = 'RECHAZADO'),
      'sin_media', (SELECT count(*) FROM capturas c WHERE c.torneo_id = t.id AND NOT EXISTS (SELECT 1 FROM captura_media m WHERE m.captura_id = c.id)),
      'por_dia', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
        SELECT date(coalesce(hora_captura, created_at) AT TIME ZONE 'America/Mexico_City') AS dia,
               tipo, count(*) AS n
        FROM capturas WHERE torneo_id = t.id AND estado <> 'RECHAZADO' GROUP BY 1,2 ORDER BY 1,2) x),
      'por_especie', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
        SELECT especie, tipo, count(*) AS n, count(*) FILTER (WHERE tag) AS con_tag
        FROM capturas WHERE torneo_id = t.id AND estado <> 'RECHAZADO' GROUP BY 1,2 ORDER BY 3 DESC) x),
      'motivos_rechazo', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
        SELECT coalesce(motivo_rechazo, '(sin motivo)') AS motivo, count(*) AS n
        FROM capturas WHERE torneo_id = t.id AND estado = 'RECHAZADO' GROUP BY 1 ORDER BY 2 DESC LIMIT 20) x)
    ),
    'media', (SELECT jsonb_build_object(
        'archivos', count(*),
        'gb_total', round(sum(file_size_bytes)/1024.0/1024/1024, 2),
        'promedio_mb', round(avg(file_size_bytes)/1024.0/1024, 1),
        'maximo_mb', round(max(file_size_bytes)/1024.0/1024, 1))
      FROM captura_media m JOIN capturas c ON c.id = m.captura_id WHERE c.torneo_id = t.id),
    'jueceo', (SELECT jsonb_build_object(
        'minutos_promedio', round(avg(EXTRACT(EPOCH FROM (updated_at - created_at))/60)),
        'minutos_mediana', round(percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (updated_at - created_at))/60)),
        'bajo_30min', count(*) FILTER (WHERE updated_at - created_at <= interval '30 minutes'),
        'total', count(*))
      FROM capturas WHERE torneo_id = t.id AND estado IN ('PUBLICADO','VALIDADO','RECHAZADO')),
    'dinero', jsonb_build_object(
      'por_tipo', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
        SELECT tipo, count(*) AS n, sum(monto) AS monto FROM ingresos WHERE torneo_id = t.id GROUP BY 1 ORDER BY 3 DESC) x),
      'total', (SELECT coalesce(sum(monto), 0) FROM ingresos WHERE torneo_id = t.id),
      'con_tarjeta', (SELECT count(*) FROM ingresos WHERE torneo_id = t.id AND stripe_payment_intent_id IS NOT NULL),
      'verificados', (SELECT count(*) FROM ingresos WHERE torneo_id = t.id AND stripe_verified),
      'comisiones', (SELECT coalesce(sum(stripe_fee), 0) FROM ingresos WHERE torneo_id = t.id),
      'pollas', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
        SELECT p.nombre, ip.estado, count(*) AS n, sum(ip.aporte) AS monto
        FROM inscripcion_pollas ip
        JOIN pollas p ON p.id = ip.polla_id
        JOIN inscripciones i ON i.id = ip.inscripcion_id
        WHERE i.torneo_id = t.id GROUP BY 1,2 ORDER BY 1) x)
    ),
    'lideres', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
      SELECT e.nombre, count(*) AS capturas,
             count(*) FILTER (WHERE c.estado = 'PUBLICADO') AS publicadas,
             sum(c.puntos) FILTER (WHERE c.estado = 'PUBLICADO' AND c.tipo = 'LIBERACION') AS puntos
      FROM capturas c JOIN equipos e ON e.id = c.equipo_id
      WHERE c.torneo_id = t.id GROUP BY 1 ORDER BY puntos DESC NULLS LAST LIMIT 15) x),
    'pesajes', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
      SELECT e.nombre, c.especie, c.peso_kg, c.largo_cm
      FROM capturas c JOIN equipos e ON e.id = c.equipo_id
      WHERE c.torneo_id = t.id AND c.tipo = 'PESAJE' AND c.estado = 'PUBLICADO'
      ORDER BY c.peso_kg DESC NULLS LAST LIMIT 10) x)
  ) INTO v;

  RETURN v;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_reporte_torneo(uuid) TO authenticated, service_role;
