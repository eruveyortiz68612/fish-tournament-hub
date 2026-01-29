-- Add RLS policy to allow viewing teams with paid inscriptions (for pollas leaderboard)
CREATE POLICY "Paid teams are viewable by authenticated users"
ON public.equipos
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM inscripciones i
    WHERE i.equipo_id = equipos.id
    AND i.estado_pago = 'PAGADO'
  )
  AND auth.uid() IS NOT NULL
);