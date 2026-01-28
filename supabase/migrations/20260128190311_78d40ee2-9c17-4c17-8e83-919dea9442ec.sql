-- Update the RLS policy on equipos to also show teams with VALIDADO catches
-- This allows the leaderboard to display all teams that have validated catches

DROP POLICY IF EXISTS "Published catches reveal team name only" ON public.equipos;

CREATE POLICY "Validated or published catches reveal team name"
ON public.equipos
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM capturas c
    WHERE c.equipo_id = equipos.id
    AND c.estado IN ('VALIDADO', 'PUBLICADO')
  )
);