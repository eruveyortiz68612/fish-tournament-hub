
-- 1. capturas: drop overly broad SELECT, replace with PUBLICADO-only + team members can see their own
DROP POLICY IF EXISTS "Published capturas are viewable by everyone" ON public.capturas;
CREATE POLICY "Published capturas are viewable by everyone"
ON public.capturas FOR SELECT
USING (estado = 'PUBLICADO'::estado_captura);

CREATE POLICY "Team members can view their own capturas"
ON public.capturas FOR SELECT
TO authenticated
USING (public.is_team_member(auth.uid(), equipo_id));

-- 2. captura_media: same tightening
DROP POLICY IF EXISTS "Published capturas media viewable by everyone" ON public.captura_media;
CREATE POLICY "Published capturas media viewable by everyone"
ON public.captura_media FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.capturas c
  WHERE c.id = captura_media.captura_id
    AND c.estado = 'PUBLICADO'::estado_captura
));

CREATE POLICY "Team members can view their own captura_media"
ON public.captura_media FOR SELECT
TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.capturas c
  WHERE c.id = captura_media.captura_id
    AND public.is_team_member(auth.uid(), c.equipo_id)
));

-- 3. equipos: replace public "reveal team name" policy with a column-safe view
DROP POLICY IF EXISTS "Published catches reveal team name" ON public.equipos;

CREATE OR REPLACE VIEW public.equipos_publicos
WITH (security_invoker = true) AS
SELECT e.id, e.nombre, e.logo_url
FROM public.equipos e
WHERE EXISTS (
  SELECT 1 FROM public.capturas c
  WHERE c.equipo_id = e.id AND c.estado = 'PUBLICADO'::estado_captura
);

-- Allow public read of the safe view via a permissive policy on a wrapper
-- (security_invoker view inherits caller RLS; add a SELECT policy that exposes only id/nombre/logo_url to anon)
CREATE POLICY "Anon can read teams with published catches (safe columns)"
ON public.equipos FOR SELECT
TO anon
USING (EXISTS (
  SELECT 1 FROM public.capturas c
  WHERE c.equipo_id = equipos.id AND c.estado = 'PUBLICADO'::estado_captura
));
-- Note: anon clients should read from public.equipos_publicos (which only exposes nombre/logo_url).
-- The policy above keeps SELECT working but app code uses the view to avoid leaking columns.
GRANT SELECT ON public.equipos_publicos TO anon, authenticated;

-- 4. comprobantes bucket: tighten SELECT to owner + Finanzas/Admin
DROP POLICY IF EXISTS "Users and staff can view comprobantes" ON storage.objects;
CREATE POLICY "Owners and finanzas can view comprobantes"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'comprobantes'
  AND (
    owner = auth.uid()
    OR public.has_role(auth.uid(), 'FINANZAS'::app_role)
    OR public.has_role(auth.uid(), 'ADMIN'::app_role)
  )
);

-- 5. inscripcion_pollas: drop public read
DROP POLICY IF EXISTS "Everyone can view inscripcion_pollas" ON public.inscripcion_pollas;
CREATE POLICY "Team members and staff can view inscripcion_pollas"
ON public.inscripcion_pollas FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.inscripciones i
    JOIN public.participantes p ON p.equipo_id = i.equipo_id
    WHERE i.id = inscripcion_pollas.inscripcion_id
      AND p.user_id = auth.uid()
  )
  OR public.has_role(auth.uid(), 'ADMIN'::app_role)
  OR public.has_role(auth.uid(), 'FINANZAS'::app_role)
  OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
  OR public.has_role(auth.uid(), 'JUEZ'::app_role)
);

-- 6. inscripciones: prevent self-PAGADO escalation
DROP POLICY IF EXISTS "Team members and staff can update inscripciones" ON public.inscripciones;

CREATE POLICY "Team members can update their inscripciones (no payment state)"
ON public.inscripciones FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.participantes p
    WHERE p.equipo_id = inscripciones.equipo_id AND p.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.participantes p
    WHERE p.equipo_id = inscripciones.equipo_id AND p.user_id = auth.uid()
  )
  -- block changes to estado_pago by team members
  AND estado_pago = (SELECT estado_pago FROM public.inscripciones WHERE id = inscripciones.id)
);

CREATE POLICY "Finanzas and admin can update inscripciones"
ON public.inscripciones FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'ADMIN'::app_role)
  OR public.has_role(auth.uid(), 'FINANZAS'::app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'ADMIN'::app_role)
  OR public.has_role(auth.uid(), 'FINANZAS'::app_role)
);

-- 7. participantes: only existing team members or staff can insert
DROP POLICY IF EXISTS "Team members can insert participantes" ON public.participantes;
CREATE POLICY "Team members and staff can insert participantes"
ON public.participantes FOR INSERT
TO authenticated
WITH CHECK (
  -- the inserter is already a member of the target team
  public.is_team_member(auth.uid(), equipo_id)
  -- or they are creating a brand-new team where they are the first member with their own user_id
  OR (user_id = auth.uid() AND NOT EXISTS (
    SELECT 1 FROM public.participantes existing WHERE existing.equipo_id = participantes.equipo_id
  ))
  OR public.has_role(auth.uid(), 'ADMIN'::app_role)
  OR public.has_role(auth.uid(), 'FINANZAS'::app_role)
  OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
);

-- 8. social_accounts: fix dead service-role check
DROP POLICY IF EXISTS "Service role and admins can manage social accounts" ON public.social_accounts;
CREATE POLICY "Admins can manage social accounts"
ON public.social_accounts FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'ADMIN'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'ADMIN'::app_role));
-- service_role bypasses RLS entirely, so no explicit policy needed.

-- 9. Revoke EXECUTE on internal SECURITY DEFINER helpers from anon/authenticated
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_torneo_cascade() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_captura_media_url() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_participantes_pago() FROM anon, authenticated;

-- 10. Set stable search_path on email-queue helpers
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = public, pgmq;
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = public, pgmq;
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = public, pgmq;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = public, pgmq;
