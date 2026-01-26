-- Fix RLS for equipos INSERT: ensure a permissive policy exists
-- The previous policy was created as RESTRICTIVE (permissive = false), which blocks inserts if no permissive policy exists.

DROP POLICY IF EXISTS "Authenticated users can create teams" ON public.equipos;

-- Recreate as PERMISSIVE (default) for authenticated users
CREATE POLICY "Authenticated users can create teams"
ON public.equipos
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);
