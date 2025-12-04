-- Fix the cascade delete function - correct order of deletions
CREATE OR REPLACE FUNCTION public.delete_torneo_cascade()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  equipo_ids uuid[];
  captura_ids uuid[];
BEGIN
  -- Get all equipo_ids from inscripciones for this tournament
  SELECT ARRAY_AGG(equipo_id) INTO equipo_ids
  FROM inscripciones
  WHERE torneo_id = OLD.id;

  -- Get all captura_ids for this tournament BEFORE deleting them
  SELECT ARRAY_AGG(id) INTO captura_ids
  FROM capturas
  WHERE torneo_id = OLD.id;

  -- Delete leaderboard_publicado entries FIRST (before deleting capturas)
  IF captura_ids IS NOT NULL THEN
    DELETE FROM leaderboard_publicado 
    WHERE captura_id = ANY(captura_ids);
  END IF;

  -- Now delete capturas for this tournament
  DELETE FROM capturas WHERE torneo_id = OLD.id;

  -- Delete inscripcion_pollas for inscripciones of this tournament
  DELETE FROM inscripcion_pollas 
  WHERE inscripcion_id IN (SELECT id FROM inscripciones WHERE torneo_id = OLD.id);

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