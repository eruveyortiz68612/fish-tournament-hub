-- Add PENDIENTE_PUBLICACION to estado_captura enum
ALTER TYPE estado_captura ADD VALUE IF NOT EXISTS 'PENDIENTE_PUBLICACION';

-- Allow JUEZ/ADMIN/OPERACIONES to delete from leaderboard_publicado (for despublicar)
CREATE POLICY "Judges can delete from leaderboard"
ON public.leaderboard_publicado
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'JUEZ'::app_role)
  OR has_role(auth.uid(), 'OPERACIONES'::app_role)
  OR has_role(auth.uid(), 'ADMIN'::app_role)
);