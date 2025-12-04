-- Create a function to delete all related data when a tournament is deleted
CREATE OR REPLACE FUNCTION public.delete_torneo_cascade()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  equipo_ids uuid[];
BEGIN
  -- Get all equipo_ids from inscripciones for this tournament
  SELECT ARRAY_AGG(equipo_id) INTO equipo_ids
  FROM inscripciones
  WHERE torneo_id = OLD.id;

  -- Delete capturas for this tournament
  DELETE FROM capturas WHERE torneo_id = OLD.id;

  -- Delete inscripcion_pollas for inscripciones of this tournament
  DELETE FROM inscripcion_pollas 
  WHERE inscripcion_id IN (SELECT id FROM inscripciones WHERE torneo_id = OLD.id);

  -- Delete leaderboard_publicado entries for capturas of this tournament
  DELETE FROM leaderboard_publicado 
  WHERE captura_id IN (SELECT id FROM capturas WHERE torneo_id = OLD.id);

  -- Delete inscripciones for this tournament
  DELETE FROM inscripciones WHERE torneo_id = OLD.id;

  -- Delete participantes for equipos that were registered in this tournament
  IF equipo_ids IS NOT NULL THEN
    DELETE FROM participantes WHERE equipo_id = ANY(equipo_ids);
    
    -- Delete the equipos
    DELETE FROM equipos WHERE id = ANY(equipo_ids);
  END IF;

  RETURN OLD;
END;
$$;

-- Create trigger to run before tournament deletion
DROP TRIGGER IF EXISTS trigger_delete_torneo_cascade ON torneos;
CREATE TRIGGER trigger_delete_torneo_cascade
  BEFORE DELETE ON torneos
  FOR EACH ROW
  EXECUTE FUNCTION public.delete_torneo_cascade();

-- Allow admins to delete torneos
CREATE POLICY "Admins can delete torneos" 
ON public.torneos 
FOR DELETE 
USING (has_role(auth.uid(), 'ADMIN'::app_role));