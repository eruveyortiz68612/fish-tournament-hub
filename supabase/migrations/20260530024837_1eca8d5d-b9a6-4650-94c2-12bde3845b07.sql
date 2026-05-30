DROP POLICY IF EXISTS "Team members can view their teams" ON public.equipos;
CREATE POLICY "Team members can view their teams"
ON public.equipos
FOR SELECT
USING (
  (EXISTS (SELECT 1 FROM participantes p WHERE p.equipo_id = equipos.id AND p.user_id = auth.uid()))
  OR has_role(auth.uid(), 'ADMIN'::app_role)
  OR has_role(auth.uid(), 'JUEZ'::app_role)
  OR has_role(auth.uid(), 'FINANZAS'::app_role)
  OR has_role(auth.uid(), 'OPERACIONES'::app_role)
  OR has_role(auth.uid(), 'MARKETING'::app_role)
);

DROP POLICY IF EXISTS "Participantes visible to team members and staff" ON public.participantes;
CREATE POLICY "Participantes visible to team members and staff"
ON public.participantes
FOR SELECT
USING (
  (user_id = auth.uid())
  OR is_team_member(auth.uid(), equipo_id)
  OR has_role(auth.uid(), 'ADMIN'::app_role)
  OR has_role(auth.uid(), 'JUEZ'::app_role)
  OR has_role(auth.uid(), 'FINANZAS'::app_role)
  OR has_role(auth.uid(), 'OPERACIONES'::app_role)
  OR has_role(auth.uid(), 'MARKETING'::app_role)
);