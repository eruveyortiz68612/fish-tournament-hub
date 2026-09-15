CREATE OR REPLACE FUNCTION public.torneo_acepta_capturas(_torneo_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.torneos t
    WHERE t.id = _torneo_id
      AND COALESCE(t.finalizado, false) = false
      AND COALESCE(t.cerrado_capturas, false) = false
  )
$$;

CREATE OR REPLACE FUNCTION public.participa_en_torneo(_user_id uuid, _torneo_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.participantes p
    JOIN public.inscripciones i ON i.equipo_id = p.equipo_id
    WHERE p.user_id = _user_id
      AND i.torneo_id = _torneo_id
  )
$$;

DROP POLICY IF EXISTS "Team members can create capturas" ON public.capturas;
CREATE POLICY "Team members can create capturas"
ON public.capturas
FOR INSERT
TO authenticated
WITH CHECK (
  public.torneo_acepta_capturas(torneo_id)
  AND (
    public.is_team_member(auth.uid(), equipo_id)
    OR public.has_role(auth.uid(), 'ADMIN'::app_role)
    OR public.has_role(auth.uid(), 'JUEZ'::app_role)
    OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
  )
);

DROP POLICY IF EXISTS "Torneos reales visibles para todos, prueba solo staff" ON public.torneos;
CREATE POLICY "Torneos reales visibles para todos, prueba solo staff"
ON public.torneos
FOR SELECT
USING (
  es_prueba = false
  OR public.is_staff(auth.uid())
  OR public.participa_en_torneo(auth.uid(), id)
);