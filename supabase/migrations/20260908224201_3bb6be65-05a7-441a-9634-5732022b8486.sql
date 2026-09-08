CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('ADMIN','FINANZAS','JUEZ','MARKETING','OPERACIONES')
  )
$$;

CREATE OR REPLACE FUNCTION public.is_torneo_prueba(_torneo_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT es_prueba FROM public.torneos WHERE id = _torneo_id), false)
$$;

-- torneos
DROP POLICY IF EXISTS "Torneos are viewable by everyone" ON public.torneos;
CREATE POLICY "Torneos reales visibles para todos, prueba solo staff"
ON public.torneos FOR SELECT
USING (es_prueba = false OR public.is_staff(auth.uid()));

-- capturas
DROP POLICY IF EXISTS "Published capturas are viewable by everyone" ON public.capturas;
CREATE POLICY "Published capturas are viewable by everyone"
ON public.capturas FOR SELECT
USING (
  estado = 'PUBLICADO'::estado_captura
  AND (NOT public.is_torneo_prueba(torneo_id) OR public.is_staff(auth.uid()))
);

-- inscripciones
DROP POLICY IF EXISTS "Paid inscriptions are viewable by authenticated users" ON public.inscripciones;
CREATE POLICY "Paid inscriptions are viewable by authenticated users"
ON public.inscripciones FOR SELECT
USING (
  estado_pago = 'PAGADO'::estado_pago
  AND auth.uid() IS NOT NULL
  AND (NOT public.is_torneo_prueba(torneo_id) OR public.is_staff(auth.uid()))
);

-- leaderboard_publicado
DROP POLICY IF EXISTS "Leaderboard is viewable by everyone" ON public.leaderboard_publicado;
CREATE POLICY "Leaderboard is viewable by everyone"
ON public.leaderboard_publicado FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.capturas c
    WHERE c.id = leaderboard_publicado.captura_id
      AND (NOT public.is_torneo_prueba(c.torneo_id) OR public.is_staff(auth.uid()))
  )
);

-- avisos
DROP POLICY IF EXISTS "Anon read published global avisos" ON public.avisos;
CREATE POLICY "Anon read published global avisos"
ON public.avisos FOR SELECT TO anon
USING (
  estado = 'publicado'::aviso_estado
  AND audiencia = 'global'::aviso_audiencia
  AND publicar_en <= now()
  AND (expira_en IS NULL OR expira_en > now())
  AND (torneo_id IS NULL OR NOT public.is_torneo_prueba(torneo_id))
);

DROP POLICY IF EXISTS "Auth read published avisos" ON public.avisos;
CREATE POLICY "Auth read published avisos"
ON public.avisos FOR SELECT TO authenticated
USING (
  estado = 'publicado'::aviso_estado
  AND publicar_en <= now()
  AND (expira_en IS NULL OR expira_en > now())
  AND (torneo_id IS NULL OR NOT public.is_torneo_prueba(torneo_id) OR public.is_staff(auth.uid()))
);