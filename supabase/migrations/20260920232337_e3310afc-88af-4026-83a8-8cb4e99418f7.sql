CREATE OR REPLACE FUNCTION public.sync_participantes_pago()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.estado_pago = 'PAGADO' AND (OLD.estado_pago IS DISTINCT FROM 'PAGADO') THEN
    UPDATE public.participantes
       SET estado_pago = 'PAGADO',
           inscripcion_id = COALESCE(inscripcion_id, NEW.id)
     WHERE (inscripcion_id = NEW.id OR equipo_id = NEW.equipo_id)
       AND estado_pago <> 'PAGADO';
  ELSIF NEW.estado_pago = 'RECHAZADO' AND (OLD.estado_pago IS DISTINCT FROM 'RECHAZADO') THEN
    UPDATE public.participantes
       SET estado_pago = 'RECHAZADO'
     WHERE inscripcion_id = NEW.id
       AND agregado_post_inscripcion = true
       AND estado_pago <> 'PAGADO';
  END IF;
  RETURN NEW;
END;
$function$;