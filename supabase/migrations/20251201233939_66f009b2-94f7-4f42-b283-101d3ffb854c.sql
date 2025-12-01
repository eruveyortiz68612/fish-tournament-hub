-- Drop the existing ALL policy for judges
DROP POLICY IF EXISTS "Judges can manage all capturas" ON capturas;

-- Create separate policies for different operations

-- Judges can SELECT all capturas
CREATE POLICY "Judges can view all capturas"
ON capturas
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'JUEZ'::app_role) 
  OR has_role(auth.uid(), 'OPERACIONES'::app_role) 
  OR has_role(auth.uid(), 'ADMIN'::app_role)
);

-- Judges can UPDATE all capturas (even if tournament is finalized)
CREATE POLICY "Judges can update all capturas"
ON capturas
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'JUEZ'::app_role) 
  OR has_role(auth.uid(), 'OPERACIONES'::app_role) 
  OR has_role(auth.uid(), 'ADMIN'::app_role)
)
WITH CHECK (
  has_role(auth.uid(), 'JUEZ'::app_role) 
  OR has_role(auth.uid(), 'OPERACIONES'::app_role) 
  OR has_role(auth.uid(), 'ADMIN'::app_role)
);

-- Judges can DELETE capturas (even if tournament is finalized)
CREATE POLICY "Judges can delete capturas"
ON capturas
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'JUEZ'::app_role) 
  OR has_role(auth.uid(), 'OPERACIONES'::app_role) 
  OR has_role(auth.uid(), 'ADMIN'::app_role)
);