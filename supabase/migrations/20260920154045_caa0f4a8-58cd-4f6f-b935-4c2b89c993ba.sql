DROP POLICY IF EXISTS "Capture media restricted view" ON storage.objects;

CREATE POLICY "Capture media restricted view"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'capturas'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_role(auth.uid(), 'ADMIN'::app_role)
    OR public.has_role(auth.uid(), 'JUEZ'::app_role)
    OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
    OR public.has_role(auth.uid(), 'MARKETING'::app_role)
    OR EXISTS (
      SELECT 1
      FROM public.capturas c
      WHERE (
        c.media_url = storage.objects.name
        OR EXISTS (
          SELECT 1
          FROM public.captura_media cm
          WHERE cm.captura_id = c.id
            AND cm.media_url = storage.objects.name
        )
      )
      AND (
        c.estado = 'PUBLICADO'::estado_captura
        OR public.is_team_member(auth.uid(), c.equipo_id)
      )
    )
  )
);