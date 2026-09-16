CREATE OR REPLACE FUNCTION public.cambiar_inscripcion_a_transferencia(
  _inscripcion_id uuid,
  _ficha_url text
)
RETURNS TABLE(total_actualizado integer, estado_actualizado public.estado_pago)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _inscripcion public.inscripciones%ROWTYPE;
  _nuevo_total integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para enviar comprobantes.';
  END IF;

  IF NULLIF(btrim(_ficha_url), '') IS NULL THEN
    RAISE EXCEPTION 'Debes subir al menos un comprobante.';
  END IF;

  SELECT *
    INTO _inscripcion
    FROM public.inscripciones
   WHERE id = _inscripcion_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inscripción no encontrada.';
  END IF;

  IF NOT public.is_team_member(auth.uid(), _inscripcion.equipo_id) THEN
    RAISE EXCEPTION 'No tienes permiso para modificar esta inscripción.';
  END IF;

  IF _inscripcion.estado_pago <> 'PENDIENTE_PAGO'::public.estado_pago
     OR _inscripcion.metodo_pago <> 'stripe' THEN
    RAISE EXCEPTION 'Esta inscripción ya no puede cambiarse a transferencia.';
  END IF;

  _nuevo_total := GREATEST(0, round((_inscripcion.total * 0.95824) - 348)::integer);

  UPDATE public.inscripciones
     SET metodo_pago = 'transferencia',
         estado_pago = 'EN_REVISION'::public.estado_pago,
         total = _nuevo_total,
         ficha_url = _ficha_url
   WHERE id = _inscripcion_id;

  RETURN QUERY
  SELECT _nuevo_total, 'EN_REVISION'::public.estado_pago;
END;
$$;

REVOKE ALL ON FUNCTION public.cambiar_inscripcion_a_transferencia(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cambiar_inscripcion_a_transferencia(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.cambiar_inscripcion_a_transferencia(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cambiar_inscripcion_a_transferencia(uuid, text) TO service_role;