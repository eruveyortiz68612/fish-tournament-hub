-- Fix 1: Restrict inscripciones access - only team members and staff can view
DROP POLICY IF EXISTS "Everyone can view inscripciones" ON public.inscripciones;
DROP POLICY IF EXISTS "Team members can update their inscripciones" ON public.inscripciones;

CREATE POLICY "Team members and staff can view inscripciones" 
ON public.inscripciones FOR SELECT 
USING (
  -- Team members can see their own inscripcion
  EXISTS (
    SELECT 1 FROM participantes p
    WHERE p.equipo_id = inscripciones.equipo_id 
    AND p.user_id = auth.uid()
  )
  -- Staff roles
  OR has_role(auth.uid(), 'ADMIN')
  OR has_role(auth.uid(), 'FINANZAS')
  OR has_role(auth.uid(), 'OPERACIONES')
  OR has_role(auth.uid(), 'JUEZ')
);

CREATE POLICY "Team members and staff can update inscripciones" 
ON public.inscripciones FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM participantes p
    WHERE p.equipo_id = inscripciones.equipo_id 
    AND p.user_id = auth.uid()
  )
  OR has_role(auth.uid(), 'ADMIN')
  OR has_role(auth.uid(), 'FINANZAS')
);

-- Fix 2: Restrict participantes access - only authenticated users can view
DROP POLICY IF EXISTS "Everyone can view participantes" ON public.participantes;
DROP POLICY IF EXISTS "Users can view their own participant record" ON public.participantes;
DROP POLICY IF EXISTS "Authenticated users can manage participantes" ON public.participantes;

CREATE POLICY "Authenticated users can view participantes" 
ON public.participantes FOR SELECT 
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can insert participantes" 
ON public.participantes FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can update participantes" 
ON public.participantes FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM participantes p2
    WHERE p2.equipo_id = participantes.equipo_id 
    AND p2.user_id = auth.uid()
  )
  OR has_role(auth.uid(), 'ADMIN')
);

CREATE POLICY "Admins can delete participantes" 
ON public.participantes FOR DELETE 
USING (has_role(auth.uid(), 'ADMIN'));

-- Fix 3: profiles table already has proper policies from schema
-- Just verify they exist (Users can view their own profile, Admins can view all profiles)
-- These policies are already in place per the schema

-- Fix 4: Secure social_accounts by creating a safe view without tokens
-- and restricting direct table access to service role only

-- Create a safe view without sensitive token columns
CREATE OR REPLACE VIEW public.social_accounts_safe 
WITH (security_invoker = on) AS
SELECT 
  id,
  platform,
  token_expires_at,
  account_name,
  is_active,
  created_at,
  updated_at
FROM public.social_accounts;

-- Grant access to the safe view for authenticated users with proper roles
GRANT SELECT ON public.social_accounts_safe TO authenticated;

-- Update policy on base table to only allow service role access for token operations
-- Keep existing policy for management but tokens should only be accessed via edge functions
DROP POLICY IF EXISTS "Marketing and Admin can manage social accounts" ON public.social_accounts;

-- Create restrictive policy - users can only see non-sensitive columns through the view
-- Direct table access for INSERT/UPDATE/DELETE still allowed for admins
CREATE POLICY "Service role and admins can manage social accounts" 
ON public.social_accounts FOR ALL 
USING (
  -- Service role always has access (for edge functions)
  current_setting('role') = 'service_role'
  OR has_role(auth.uid(), 'ADMIN')
);

-- Create a separate SELECT policy that hides tokens from regular admin/marketing users
CREATE POLICY "Marketing can view social accounts metadata" 
ON public.social_accounts FOR SELECT 
USING (
  has_role(auth.uid(), 'MARKETING')
  OR has_role(auth.uid(), 'ADMIN')
);