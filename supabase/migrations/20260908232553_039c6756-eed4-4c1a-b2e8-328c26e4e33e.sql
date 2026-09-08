
CREATE OR REPLACE FUNCTION public.equipo_editable(_equipo_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.inscripciones i
    JOIN public.torneos t ON t.id = i.torneo_id
    WHERE i.equipo_id = _equipo_id
      AND COALESCE(t.finalizado, false) = false
      AND COALESCE(t.cerrado_capturas, false) = false
      AND COALESCE(t.fecha_inicio, (CURRENT_DATE + 1)) > CURRENT_DATE
  )
$$;

GRANT EXECUTE ON FUNCTION public.equipo_editable(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Team members can update their teams" ON public.equipos;
CREATE POLICY "Team members can update their teams"
ON public.equipos
FOR UPDATE
TO authenticated
USING (
  (EXISTS (SELECT 1 FROM public.participantes p WHERE p.equipo_id = equipos.id AND p.user_id = auth.uid())
    AND public.equipo_editable(equipos.id))
  OR public.has_role(auth.uid(), 'ADMIN'::app_role)
);

DROP POLICY IF EXISTS "Team members can update participantes" ON public.participantes;
CREATE POLICY "Team members can update participantes"
ON public.participantes
FOR UPDATE
TO authenticated
USING (
  (public.is_team_member(auth.uid(), equipo_id) AND public.equipo_editable(equipo_id))
  OR public.has_role(auth.uid(), 'ADMIN'::app_role)
);

CREATE POLICY "Team members can remove participantes before start"
ON public.participantes
FOR DELETE
TO authenticated
USING (
  public.is_team_member(auth.uid(), equipo_id)
  AND public.equipo_editable(equipo_id)
  AND es_responsable = false
  AND NOT EXISTS (
    SELECT 1 FROM public.capturas c WHERE c.participante_id = participantes.id
  )
);
