-- Fix overly-permissive RLS policies flagged by the linter

-- 1) inscripciones: tighten INSERT policy (was WITH CHECK true)
DROP POLICY IF EXISTS "Authenticated users can create inscripciones" ON public.inscripciones;

CREATE POLICY "Team members and staff can create inscripciones"
ON public.inscripciones
FOR INSERT
TO authenticated
WITH CHECK (
  -- Must be authenticated AND must belong to the team (or be staff)
  (
    EXISTS (
      SELECT 1
      FROM public.participantes p
      WHERE p.equipo_id = inscripciones.equipo_id
        AND p.user_id = auth.uid()
    )
    OR public.has_role(auth.uid(), 'ADMIN'::public.app_role)
    OR public.has_role(auth.uid(), 'FINANZAS'::public.app_role)
    OR public.has_role(auth.uid(), 'OPERACIONES'::public.app_role)
    OR public.has_role(auth.uid(), 'JUEZ'::public.app_role)
  )
);

-- 2) inscripcion_pollas: replace ALL/true policy with scoped member/staff policy
DROP POLICY IF EXISTS "Authenticated users can manage inscripcion_pollas" ON public.inscripcion_pollas;

CREATE POLICY "Team members and staff can manage inscripcion_pollas"
ON public.inscripcion_pollas
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.inscripciones i
    JOIN public.participantes p
      ON p.equipo_id = i.equipo_id
    WHERE i.id = inscripcion_pollas.inscripcion_id
      AND p.user_id = auth.uid()
  )
  OR public.has_role(auth.uid(), 'ADMIN'::public.app_role)
  OR public.has_role(auth.uid(), 'FINANZAS'::public.app_role)
  OR public.has_role(auth.uid(), 'OPERACIONES'::public.app_role)
  OR public.has_role(auth.uid(), 'JUEZ'::public.app_role)
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.inscripciones i
    JOIN public.participantes p
      ON p.equipo_id = i.equipo_id
    WHERE i.id = inscripcion_pollas.inscripcion_id
      AND p.user_id = auth.uid()
  )
  OR public.has_role(auth.uid(), 'ADMIN'::public.app_role)
  OR public.has_role(auth.uid(), 'FINANZAS'::public.app_role)
  OR public.has_role(auth.uid(), 'OPERACIONES'::public.app_role)
  OR public.has_role(auth.uid(), 'JUEZ'::public.app_role)
);
