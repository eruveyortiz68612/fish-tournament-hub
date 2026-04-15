-- Drop the overly permissive SELECT policy
DROP POLICY "Authenticated users can view participantes" ON public.participantes;

-- Create restrictive SELECT policy: team members, staff, or self
CREATE POLICY "Participantes visible to team members and staff"
ON public.participantes
FOR SELECT
USING (
  -- Own record
  user_id = auth.uid()
  -- Same team member
  OR EXISTS (
    SELECT 1 FROM public.participantes p2
    WHERE p2.equipo_id = participantes.equipo_id
      AND p2.user_id = auth.uid()
  )
  -- Staff roles
  OR has_role(auth.uid(), 'ADMIN'::app_role)
  OR has_role(auth.uid(), 'JUEZ'::app_role)
  OR has_role(auth.uid(), 'FINANZAS'::app_role)
  OR has_role(auth.uid(), 'OPERACIONES'::app_role)
);