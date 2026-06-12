GRANT SELECT ON public.avisos TO anon;

CREATE POLICY "Anon read published global avisos"
ON public.avisos FOR SELECT TO anon
USING (
  estado = 'publicado'
  AND audiencia = 'global'
  AND publicar_en <= now()
  AND (expira_en IS NULL OR expira_en > now())
);