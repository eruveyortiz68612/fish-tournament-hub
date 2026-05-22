DROP POLICY IF EXISTS "Validated or published catches reveal team name" ON public.equipos;

CREATE POLICY "Published catches reveal team name"
ON public.equipos
FOR SELECT
TO public
USING (
  EXISTS (
    SELECT 1 FROM public.capturas c
    WHERE c.equipo_id = equipos.id
      AND c.estado = 'PUBLICADO'::estado_captura
  )
);