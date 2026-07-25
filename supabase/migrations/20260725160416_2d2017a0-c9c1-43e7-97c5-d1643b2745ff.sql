-- Storage: capturas — restrict uploads to the user's own folder
DROP POLICY IF EXISTS "Authenticated users can upload capture media" ON storage.objects;
CREATE POLICY "Users can upload capture media to own folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'capturas'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Storage: permisos — restrict uploads to the user's own filename prefix or staff
DROP POLICY IF EXISTS "Authenticated users can upload permits" ON storage.objects;
CREATE POLICY "Users can upload own permit files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'permisos'
  AND (
    name LIKE (auth.uid()::text || '-%')
    OR public.has_role(auth.uid(), 'ADMIN'::app_role)
    OR public.has_role(auth.uid(), 'OPERACIONES'::app_role)
  )
);

-- Storage: comprobantes — restrict uploads to the user's own prefix
-- or to poll-upgrade files whose inscripcion belongs to the user's team.
-- Finanzas/Admin retain their own separate INSERT policy.
DROP POLICY IF EXISTS "Authenticated users can upload comprobantes" ON storage.objects;
CREATE POLICY "Users can upload own comprobantes"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'comprobantes'
  AND (
    name LIKE (auth.uid()::text || '-%')
    OR (
      name LIKE 'upgrade_%'
      AND EXISTS (
        SELECT 1
        FROM public.inscripciones i
        WHERE i.id::text = split_part(substring(name from 9), '_', 1)
          AND public.is_team_member(auth.uid(), i.equipo_id)
      )
    )
  )
);

-- Equipos: remove the overly broad policy that exposed contact/permit data
-- to every authenticated user. Members and staff still see teams through
-- the existing "Team members can view their teams" policy.
DROP POLICY IF EXISTS "Paid teams are viewable by authenticated users" ON public.equipos;
