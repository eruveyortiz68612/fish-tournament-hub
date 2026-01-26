-- Fix OAuth token exposure to MARKETING users
-- MARKETING users should only access the safe view (social_accounts_safe) without tokens

-- Drop the policy that allows MARKETING to SELECT from base table
DROP POLICY IF EXISTS "Marketing can view social accounts metadata" ON public.social_accounts;

-- The existing "Service role and admins can manage social accounts" policy remains
-- which allows only service_role and ADMIN full access to the base table with tokens

-- Verify the safe view exists and has proper security
-- The view social_accounts_safe was created in migration 20260126183455 and excludes tokens

-- Grant authenticated users access to the safe view for MARKETING role queries
GRANT SELECT ON public.social_accounts_safe TO authenticated;