-- ============ TABLAS ============

CREATE TABLE public.app_eventos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid,
  equipo_id uuid,
  sesion_id text,
  tipo text NOT NULL,
  nivel text NOT NULL DEFAULT 'info',
  pantalla text,
  mensaje text,
  detalle jsonb NOT NULL DEFAULT '{}'::jsonb,
  app_version text,
  user_agent text,
  plataforma text,
  conexion text,
  duracion_ms integer,
  incidente_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_app_eventos_created_at ON public.app_eventos (created_at DESC);
CREATE INDEX idx_app_eventos_tipo ON public.app_eventos (tipo);
CREATE INDEX idx_app_eventos_nivel ON public.app_eventos (nivel);
CREATE INDEX idx_app_eventos_incidente ON public.app_eventos (incidente_id);

GRANT INSERT ON public.app_eventos TO anon, authenticated;
GRANT SELECT ON public.app_eventos TO authenticated;
GRANT ALL ON public.app_eventos TO service_role;

ALTER TABLE public.app_eventos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cualquiera puede reportar eventos"
  ON public.app_eventos FOR INSERT TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY "Staff puede leer eventos"
  ON public.app_eventos FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES'));

CREATE TABLE public.app_incidentes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  huella text NOT NULL UNIQUE,
  tipo text NOT NULL,
  nivel text NOT NULL DEFAULT 'error',
  titulo text NOT NULL,
  pantalla text,
  mensaje text,
  detalle_ejemplo jsonb NOT NULL DEFAULT '{}'::jsonb,
  estado text NOT NULL DEFAULT 'NUEVO',
  ocurrencias integer NOT NULL DEFAULT 0,
  usuarios_afectados integer NOT NULL DEFAULT 0,
  primera_vez timestamp with time zone NOT NULL DEFAULT now(),
  ultima_vez timestamp with time zone NOT NULL DEFAULT now(),
  resuelto_en timestamp with time zone,
  resuelto_por uuid,
  reaparecido boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_app_incidentes_estado ON public.app_incidentes (estado);
CREATE INDEX idx_app_incidentes_ultima_vez ON public.app_incidentes (ultima_vez DESC);

GRANT SELECT, UPDATE ON public.app_incidentes TO authenticated;
GRANT ALL ON public.app_incidentes TO service_role;

ALTER TABLE public.app_incidentes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff puede leer incidentes"
  ON public.app_incidentes FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES'));

CREATE POLICY "Staff puede actualizar incidentes"
  ON public.app_incidentes FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES'))
  WITH CHECK (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES'));

CREATE TABLE public.app_incidente_notas (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  incidente_id uuid NOT NULL REFERENCES public.app_incidentes(id) ON DELETE CASCADE,
  user_id uuid,
  nota text,
  estado_nuevo text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_app_incidente_notas_incidente ON public.app_incidente_notas (incidente_id);

GRANT SELECT, INSERT ON public.app_incidente_notas TO authenticated;
GRANT ALL ON public.app_incidente_notas TO service_role;

ALTER TABLE public.app_incidente_notas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff puede leer notas de incidentes"
  ON public.app_incidente_notas FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES'));

CREATE POLICY "Staff puede agregar notas de incidentes"
  ON public.app_incidente_notas FOR INSERT TO authenticated
  WITH CHECK (
    (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES'))
    AND user_id = auth.uid()
  );

CREATE TRIGGER trg_app_incidentes_updated_at
  BEFORE UPDATE ON public.app_incidentes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ REGISTRO DE EVENTOS + AGRUPACIÓN ============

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
  _ocurrido_en timestamp with time zone DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_incidente uuid;
  v_huella text;
  v_titulo text;
  v_evento uuid;
  v_ts timestamp with time zone := coalesce(_ocurrido_en, now());
BEGIN
  IF _nivel IN ('error', 'critico') THEN
    v_huella := md5(_tipo || '|' || coalesce(_pantalla, '') || '|' ||
      left(regexp_replace(coalesce(_mensaje, ''), '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d+', '#', 'g'), 200));
    v_titulo := left(coalesce(nullif(_mensaje, ''), _tipo), 180);

    INSERT INTO public.app_incidentes AS ai
      (huella, tipo, nivel, titulo, pantalla, mensaje, detalle_ejemplo,
       ocurrencias, usuarios_afectados, primera_vez, ultima_vez)
    VALUES
      (v_huella, _tipo, _nivel, v_titulo, _pantalla, _mensaje, coalesce(_detalle, '{}'::jsonb),
       1, 1, v_ts, v_ts)
    ON CONFLICT (huella) DO UPDATE
      SET ocurrencias = ai.ocurrencias + 1,
          ultima_vez = GREATEST(ai.ultima_vez, v_ts),
          nivel = _nivel,
          detalle_ejemplo = coalesce(_detalle, ai.detalle_ejemplo),
          reaparecido = CASE WHEN ai.estado = 'RESUELTO' THEN true ELSE ai.reaparecido END,
          estado = CASE WHEN ai.estado = 'RESUELTO' THEN 'NUEVO' ELSE ai.estado END
    RETURNING ai.id INTO v_incidente;
  END IF;

  INSERT INTO public.app_eventos
    (user_id, equipo_id, sesion_id, tipo, nivel, pantalla, mensaje, detalle,
     app_version, user_agent, plataforma, conexion, duracion_ms, incidente_id, created_at)
  VALUES
    (v_user, _equipo_id, _sesion_id, _tipo, _nivel, _pantalla, _mensaje, coalesce(_detalle, '{}'::jsonb),
     _app_version, _user_agent, _plataforma, _conexion, _duracion_ms, v_incidente, v_ts)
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
$$;

GRANT EXECUTE ON FUNCTION public.registrar_evento_app(text, text, text, text, jsonb, text, text, text, text, integer, text, uuid, timestamp with time zone) TO anon, authenticated, service_role;

-- ============ KPIs DEL TABLERO ============

CREATE OR REPLACE FUNCTION public.get_app_kpis(_desde timestamp with time zone DEFAULT (now() - interval '7 days'))
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v jsonb;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'OPERACIONES')) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT jsonb_build_object(
    'desde', _desde,
    'eventos_total', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde),
    'errores_total', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND nivel IN ('error','critico')),
    'sesiones_total', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND sesion_id IS NOT NULL),
    'sesiones_con_error', (SELECT count(DISTINCT sesion_id) FROM app_eventos WHERE created_at >= _desde AND sesion_id IS NOT NULL AND nivel IN ('error','critico')),
    'usuarios_afectados', (SELECT count(DISTINCT user_id) FROM app_eventos WHERE created_at >= _desde AND nivel IN ('error','critico') AND user_id IS NOT NULL),
    'subidas_ok', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'upload_exito'),
    'subidas_primer_intento', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'upload_exito' AND coalesce((detalle->>'intento')::int, 1) = 1),
    'subidas_fallidas', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'upload_error'),
    'subidas_reintento', (SELECT count(*) FROM app_eventos WHERE created_at >= _desde AND tipo = 'upload_reintento'),
    'upload_ms_promedio', (SELECT round(avg(duracion_ms)) FROM app_eventos WHERE created_at >= _desde AND tipo = 'upload_exito' AND duracion_ms IS NOT NULL),
    'versiones', (
      SELECT coalesce(jsonb_object_agg(v, c), '{}'::jsonb) FROM (
        SELECT coalesce(app_version, 'desconocida') AS v, count(DISTINCT coalesce(user_id::text, sesion_id)) AS c
        FROM app_eventos WHERE created_at >= _desde GROUP BY 1 ORDER BY 2 DESC LIMIT 12
      ) t
    ),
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
$$;

GRANT EXECUTE ON FUNCTION public.get_app_kpis(timestamp with time zone) TO authenticated, service_role;

-- ============ PURGA ============

CREATE OR REPLACE FUNCTION public.purgar_app_eventos()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE n integer;
BEGIN
  DELETE FROM public.app_eventos WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

GRANT EXECUTE ON FUNCTION public.purgar_app_eventos() TO service_role;