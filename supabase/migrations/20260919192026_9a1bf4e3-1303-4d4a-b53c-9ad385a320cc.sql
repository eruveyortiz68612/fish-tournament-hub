CREATE OR REPLACE FUNCTION public.equipo_tiene_polla_cr(_equipo_id uuid, _torneo_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.inscripcion_pollas ip
    JOIN public.inscripciones i ON i.id = ip.inscripcion_id
    WHERE i.equipo_id = _equipo_id
      AND i.torneo_id = _torneo_id
      AND i.estado_pago = 'PAGADO'
      AND ip.estado = 'activa'
      AND ip.polla_id = 'a84670f2-45b8-45a6-991a-c14ce92dc5bb'::uuid
  )
$$;

CREATE OR REPLACE FUNCTION public.validar_liberacion_polla_cr()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _modalidad modalidad_torneo;
BEGIN
  IF NEW.tipo <> 'LIBERACION'::captura_tipo THEN
    RETURN NEW;
  END IF;

  SELECT modalidad INTO _modalidad FROM public.torneos WHERE id = NEW.torneo_id;

  IF _modalidad = 'MARLIN'::modalidad_torneo
     AND NOT public.equipo_tiene_polla_cr(NEW.equipo_id, NEW.torneo_id) THEN
    RAISE EXCEPTION 'Este equipo no está participando en la polla Marlín C&R, por lo que no puede registrar liberaciones.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_liberacion_polla_cr ON public.capturas;
CREATE TRIGGER trg_validar_liberacion_polla_cr
BEFORE INSERT OR UPDATE ON public.capturas
FOR EACH ROW EXECUTE FUNCTION public.validar_liberacion_polla_cr();