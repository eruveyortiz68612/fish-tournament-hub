
-- 1. Drop anon SELECT on equipos that leaked email/phone.
-- The equipos_publicos view (id, nombre, logo_url) is the safe anon read path.
DROP POLICY IF EXISTS "Anon can read teams with published catches (safe columns)" ON public.equipos;

-- 2. Tighten capturas INSERT to require team membership (or staff).
DROP POLICY IF EXISTS "Authenticated users can create capturas" ON public.capturas;
CREATE POLICY "Team members can create capturas"
ON public.capturas
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.torneos
    WHERE torneos.id = capturas.torneo_id
      AND torneos.finalizado = false
      AND torneos.cerrado_capturas = false
  )
  AND (
    public.is_team_member(auth.uid(), capturas.equipo_id)
    OR public.has_role(auth.uid(), 'ADMIN'::app_role)
    OR public.has_role(auth.uid(), 'JUEZ'::app_role)
    OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
  )
);

-- 3. Storage: capturas bucket — restrict SELECT to published OR team member OR staff.
DROP POLICY IF EXISTS "Anyone can view capture media" ON storage.objects;
CREATE POLICY "Capture media restricted view"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'capturas'
  AND (
    public.has_role(auth.uid(), 'ADMIN'::app_role)
    OR public.has_role(auth.uid(), 'JUEZ'::app_role)
    OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
    OR public.has_role(auth.uid(), 'MARKETING'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.capturas c
      WHERE c.media_url LIKE '%' || storage.objects.name || '%'
        AND (
          c.estado = 'PUBLICADO'::estado_captura
          OR public.is_team_member(auth.uid(), c.equipo_id)
        )
    )
  )
);

-- 4. Storage: logos bucket — restrict UPDATE/DELETE to owner.
DROP POLICY IF EXISTS "Users can update their uploaded logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their uploaded logos" ON storage.objects;
CREATE POLICY "Owners can update their logos"
ON storage.objects
FOR UPDATE
USING (bucket_id = 'logos' AND owner = auth.uid())
WITH CHECK (bucket_id = 'logos' AND owner = auth.uid());
CREATE POLICY "Owners can delete their logos"
ON storage.objects
FOR DELETE
USING (bucket_id = 'logos' AND owner = auth.uid());

-- 5. Storage: permisos bucket — restrict UPDATE/DELETE to owner or staff.
DROP POLICY IF EXISTS "Authenticated users can update their permits" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete their permits" ON storage.objects;
CREATE POLICY "Owners or staff can update permits"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'permisos'
  AND (
    owner = auth.uid()
    OR public.has_role(auth.uid(), 'ADMIN'::app_role)
    OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
  )
)
WITH CHECK (
  bucket_id = 'permisos'
  AND (
    owner = auth.uid()
    OR public.has_role(auth.uid(), 'ADMIN'::app_role)
    OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
  )
);
CREATE POLICY "Owners or staff can delete permits"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'permisos'
  AND (
    owner = auth.uid()
    OR public.has_role(auth.uid(), 'ADMIN'::app_role)
    OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
  )
);
