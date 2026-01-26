-- Fix 1: Make capturas bucket private to prevent direct URL access to unpublished catches
UPDATE storage.buckets 
SET public = false 
WHERE id = 'capturas';

-- Fix 2: Restrict equipos table access - drop overly permissive policies and add proper ones
-- Drop existing overly permissive policies
DROP POLICY IF EXISTS "Authenticated users can view equipos" ON public.equipos;
DROP POLICY IF EXISTS "Authenticated users can create equipos" ON public.equipos;
DROP POLICY IF EXISTS "Authenticated users can update their equipos" ON public.equipos;

-- Create proper policies for equipos table
-- Allow team members to view their own teams
CREATE POLICY "Team members can view their teams" 
ON public.equipos 
FOR SELECT 
USING (
  -- Team members can see their team
  EXISTS (
    SELECT 1 FROM participantes p 
    WHERE p.equipo_id = equipos.id 
    AND p.user_id = auth.uid()
  )
  -- Staff can see all teams
  OR has_role(auth.uid(), 'ADMIN')
  OR has_role(auth.uid(), 'JUEZ')
  OR has_role(auth.uid(), 'FINANZAS')
  OR has_role(auth.uid(), 'OPERACIONES')
);

-- Allow authenticated users to create teams (during registration)
CREATE POLICY "Authenticated users can create teams" 
ON public.equipos 
FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

-- Allow team members to update their teams
CREATE POLICY "Team members can update their teams" 
ON public.equipos 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM participantes p 
    WHERE p.equipo_id = equipos.id 
    AND p.user_id = auth.uid()
  )
  OR has_role(auth.uid(), 'ADMIN')
);

-- Add policy for leaderboard to view public team info (nombre, capitan only via capturas join)
-- This allows leaderboard queries to work for published catches
CREATE POLICY "Published catches reveal team info" 
ON public.equipos 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM capturas c 
    WHERE c.equipo_id = equipos.id 
    AND c.estado = 'PUBLICADO'
  )
);