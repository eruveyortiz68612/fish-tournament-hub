DROP TRIGGER IF EXISTS trg_validar_liberacion_polla_cr ON public.capturas;
DROP FUNCTION IF EXISTS public.validar_liberacion_polla_cr();
DROP FUNCTION IF EXISTS public.equipo_tiene_polla_cr(uuid, uuid);