-- Allow ADMIN role to create tournaments
CREATE POLICY "Admins can create torneos"
ON public.torneos
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'ADMIN'::app_role));