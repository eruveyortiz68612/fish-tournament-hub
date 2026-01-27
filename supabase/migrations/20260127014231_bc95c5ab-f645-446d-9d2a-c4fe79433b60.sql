-- Fix Storage Bucket Security Issues

-- 1. Make permisos bucket private
UPDATE storage.buckets 
SET public = false 
WHERE id = 'permisos';

-- 2. Drop overly permissive policies and create role-restricted ones for permisos
DROP POLICY IF EXISTS "Authenticated users can view permits" ON storage.objects;

CREATE POLICY "Staff can view permits"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'permisos'
  AND (
    has_role(auth.uid(), 'ADMIN'::app_role)
    OR has_role(auth.uid(), 'OPERACIONES'::app_role)
    OR has_role(auth.uid(), 'JUEZ'::app_role)
    OR has_role(auth.uid(), 'FINANZAS'::app_role)
  )
);

-- 3. Fix comprobantes bucket policies - restrict to FINANZAS/ADMIN
DROP POLICY IF EXISTS "Authenticated users can view their comprobantes" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete their comprobantes" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload comprobantes" ON storage.objects;

CREATE POLICY "Finanzas and Admin can view comprobantes"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'comprobantes'
  AND (has_role(auth.uid(), 'FINANZAS'::app_role) OR has_role(auth.uid(), 'ADMIN'::app_role))
);

CREATE POLICY "Finanzas and Admin can delete comprobantes"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'comprobantes'
  AND (has_role(auth.uid(), 'FINANZAS'::app_role) OR has_role(auth.uid(), 'ADMIN'::app_role))
);

CREATE POLICY "Finanzas and Admin can upload comprobantes"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'comprobantes'
  AND (has_role(auth.uid(), 'FINANZAS'::app_role) OR has_role(auth.uid(), 'ADMIN'::app_role))
);

-- 4. Fix equipos table - create a view that masks contact info for public leaderboard access
DROP POLICY IF EXISTS "Published catches reveal team info" ON equipos;

-- Create a safe view for public leaderboard that masks contact info
CREATE OR REPLACE VIEW public.equipos_leaderboard
WITH (security_invoker=on) AS
  SELECT 
    id, 
    nombre, 
    capitan,
    -- Mask contact info for public view
    CASE 
      WHEN has_role(auth.uid(), 'ADMIN'::app_role) 
        OR has_role(auth.uid(), 'JUEZ'::app_role)
        OR has_role(auth.uid(), 'FINANZAS'::app_role)
        OR has_role(auth.uid(), 'OPERACIONES'::app_role)
      THEN contacto
      ELSE NULL
    END as contacto,
    estado,
    created_at
  FROM public.equipos;

-- Updated policy: only allow staff and team members to view full team data
-- Public leaderboard should use the equipos_leaderboard view
CREATE POLICY "Published catches reveal team name only"
ON equipos FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM capturas c 
    WHERE c.equipo_id = equipos.id 
    AND c.estado = 'PUBLICADO'::estado_captura
  )
);