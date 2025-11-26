-- Add finalizado field to torneos table
ALTER TABLE public.torneos 
ADD COLUMN IF NOT EXISTS finalizado boolean DEFAULT false;

-- Update capturas RLS policy to prevent insertions when tournament is finalized
DROP POLICY IF EXISTS "Authenticated users can create capturas" ON public.capturas;

CREATE POLICY "Authenticated users can create capturas"
ON public.capturas
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.torneos 
    WHERE torneos.id = torneo_id 
    AND torneos.finalizado = false
  )
);

-- Prevent updates to capturas when tournament is finalized (except for admins/judges)
DROP POLICY IF EXISTS "Judges can manage all capturas" ON public.capturas;

CREATE POLICY "Judges can manage all capturas"
ON public.capturas
FOR ALL
TO authenticated
USING (
  has_role(auth.uid(), 'JUEZ'::app_role) 
  OR has_role(auth.uid(), 'OPERACIONES'::app_role) 
  OR has_role(auth.uid(), 'ADMIN'::app_role)
)
WITH CHECK (
  (has_role(auth.uid(), 'JUEZ'::app_role) 
   OR has_role(auth.uid(), 'OPERACIONES'::app_role) 
   OR has_role(auth.uid(), 'ADMIN'::app_role))
  AND (
    -- Allow updates only if tournament is not finalized
    EXISTS (
      SELECT 1 FROM public.torneos 
      WHERE torneos.id = torneo_id 
      AND torneos.finalizado = false
    )
  )
);

-- Allow admins to update torneos to mark them as finalized
DROP POLICY IF EXISTS "Admins can update torneos" ON public.torneos;

CREATE POLICY "Admins can update torneos"
ON public.torneos
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'ADMIN'::app_role))
WITH CHECK (has_role(auth.uid(), 'ADMIN'::app_role));