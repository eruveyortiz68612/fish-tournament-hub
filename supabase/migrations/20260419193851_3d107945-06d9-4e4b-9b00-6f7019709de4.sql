-- Security definer helper to check team membership without recursion
CREATE OR REPLACE FUNCTION public.is_team_member(_user_id uuid, _equipo_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.participantes
    WHERE equipo_id = _equipo_id AND user_id = _user_id
  )
$$;

GRANT EXECUTE ON FUNCTION public.is_team_member(uuid, uuid) TO anon, authenticated;

-- Drop recursive policies
DROP POLICY IF EXISTS "Participantes visible to team members and staff" ON public.participantes;
DROP POLICY IF EXISTS "Team members can update participantes" ON public.participantes;

-- Recreate without self-reference
CREATE POLICY "Participantes visible to team members and staff"
ON public.participantes
FOR SELECT
USING (
  user_id = auth.uid()
  OR public.is_team_member(auth.uid(), equipo_id)
  OR public.has_role(auth.uid(), 'ADMIN'::app_role)
  OR public.has_role(auth.uid(), 'JUEZ'::app_role)
  OR public.has_role(auth.uid(), 'FINANZAS'::app_role)
  OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
);

CREATE POLICY "Team members can update participantes"
ON public.participantes
FOR UPDATE
USING (
  public.is_team_member(auth.uid(), equipo_id)
  OR public.has_role(auth.uid(), 'ADMIN'::app_role)
);