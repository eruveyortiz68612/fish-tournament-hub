
-- Permitir que jueces, operaciones y admin inserten capturas manuales 
-- aunque el torneo esté cerrado de capturas o finalizado
CREATE POLICY "Judges can insert capturas anytime"
ON public.capturas
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'JUEZ'::app_role)
  OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
  OR public.has_role(auth.uid(), 'ADMIN'::app_role)
);

-- Permitir lo mismo para captura_media (archivos asociados)
CREATE POLICY "Judges can insert captura_media anytime"
ON public.captura_media
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'JUEZ'::app_role)
  OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
  OR public.has_role(auth.uid(), 'ADMIN'::app_role)
);

-- Permitir a JUEZ/OPERACIONES/ADMIN insertar en leaderboard_publicado
-- (necesario para publicar la captura manual al instante)
CREATE POLICY "Judges can publish to leaderboard"
ON public.leaderboard_publicado
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'JUEZ'::app_role)
  OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
  OR public.has_role(auth.uid(), 'ADMIN'::app_role)
);
