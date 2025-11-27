-- Allow ADMIN role to update pollas
CREATE POLICY "Admins can update pollas"
ON public.pollas
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'ADMIN'::app_role))
WITH CHECK (has_role(auth.uid(), 'ADMIN'::app_role));