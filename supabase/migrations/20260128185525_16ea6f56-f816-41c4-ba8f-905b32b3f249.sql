-- Allow everyone to see basic inscription info (torneo_id, estado_pago, equipo_id) for paid inscriptions
-- This is needed for the Pollas dashboard to show all participating teams

-- First drop the existing restrictive policy
DROP POLICY IF EXISTS "Team members and staff can view inscripciones" ON public.inscripciones;

-- Create new policies: one for paid inscriptions (public) and one for detailed view (team members/staff)
CREATE POLICY "Paid inscriptions are viewable by authenticated users"
ON public.inscripciones
FOR SELECT
USING (
  estado_pago = 'PAGADO' AND auth.uid() IS NOT NULL
);

CREATE POLICY "Team members and staff can view all inscripciones"
ON public.inscripciones
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM participantes p
    WHERE p.equipo_id = inscripciones.equipo_id
    AND p.user_id = auth.uid()
  )
  OR has_role(auth.uid(), 'ADMIN')
  OR has_role(auth.uid(), 'FINANZAS')
  OR has_role(auth.uid(), 'OPERACIONES')
  OR has_role(auth.uid(), 'JUEZ')
);