
-- Fix infinite recursion in RLS policy on inscripciones
-- The policy "Team members can update their inscripciones (no payment state)"
-- had a WITH CHECK that queried inscripciones itself, causing recursion.

DROP POLICY IF EXISTS "Team members can update their inscripciones (no payment state)" ON public.inscripciones;

-- Helper to fetch current estado_pago without triggering RLS recursion
CREATE OR REPLACE FUNCTION public.get_inscripcion_estado_pago(_id uuid)
RETURNS public.estado_pago
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT estado_pago FROM public.inscripciones WHERE id = _id
$$;

CREATE POLICY "Team members can update their inscripciones (no payment state)"
ON public.inscripciones
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.participantes p
    WHERE p.equipo_id = inscripciones.equipo_id
      AND p.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.participantes p
    WHERE p.equipo_id = inscripciones.equipo_id
      AND p.user_id = auth.uid()
  )
  AND estado_pago = public.get_inscripcion_estado_pago(id)
);
