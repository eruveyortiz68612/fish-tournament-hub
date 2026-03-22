
-- Table to store which users can vote on post approvals
CREATE TABLE public.comite_aprobacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.comite_aprobacion ENABLE ROW LEVEL SECURITY;

-- Only admins can manage the committee
CREATE POLICY "Admins can manage comite_aprobacion"
ON public.comite_aprobacion
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'ADMIN'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'ADMIN'::app_role));

-- Marketing and Admin can view committee members (needed for approval panel)
CREATE POLICY "Marketing and Admin can view comite"
ON public.comite_aprobacion
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'MARKETING'::app_role) OR public.has_role(auth.uid(), 'ADMIN'::app_role));
