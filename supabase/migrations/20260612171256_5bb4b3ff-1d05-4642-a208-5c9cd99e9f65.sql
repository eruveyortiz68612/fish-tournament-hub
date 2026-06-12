
DO $$ BEGIN
  CREATE TYPE public.aviso_audiencia AS ENUM ('global','modalidad','equipo','rol');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.aviso_prioridad AS ENUM ('normal','alta','urgente');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.aviso_estado AS ENUM ('borrador','publicado','archivado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Helper: puede gestionar avisos
CREATE OR REPLACE FUNCTION public.can_manage_avisos(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id,'ADMIN'::app_role)
      OR public.has_role(_user_id,'MARKETING'::app_role);
$$;

-- AVISOS
CREATE TABLE IF NOT EXISTS public.avisos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL,
  cuerpo text NOT NULL,
  imagen_url text,
  cta_texto text,
  cta_url text,
  prioridad public.aviso_prioridad NOT NULL DEFAULT 'normal',
  audiencia public.aviso_audiencia NOT NULL DEFAULT 'global',
  audiencia_valor text,
  torneo_id uuid REFERENCES public.torneos(id) ON DELETE CASCADE,
  estado public.aviso_estado NOT NULL DEFAULT 'borrador',
  publicar_en timestamptz NOT NULL DEFAULT now(),
  expira_en timestamptz,
  autor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  push_enviado boolean NOT NULL DEFAULT false,
  push_enviado_en timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.avisos TO authenticated;
GRANT ALL ON public.avisos TO service_role;
ALTER TABLE public.avisos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth read published avisos" ON public.avisos
  FOR SELECT TO authenticated
  USING (
    estado = 'publicado'
    AND publicar_en <= now()
    AND (expira_en IS NULL OR expira_en > now())
  );

CREATE POLICY "Managers read all avisos" ON public.avisos
  FOR SELECT TO authenticated
  USING (public.can_manage_avisos(auth.uid()));

CREATE POLICY "Managers manage avisos" ON public.avisos
  FOR ALL TO authenticated
  USING (public.can_manage_avisos(auth.uid()))
  WITH CHECK (public.can_manage_avisos(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_avisos_estado_pub ON public.avisos(estado, publicar_en DESC);
CREATE INDEX IF NOT EXISTS idx_avisos_torneo ON public.avisos(torneo_id);

CREATE TRIGGER avisos_updated_at BEFORE UPDATE ON public.avisos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- LECTURAS
CREATE TABLE IF NOT EXISTS public.avisos_lecturas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aviso_id uuid NOT NULL REFERENCES public.avisos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  leido_en timestamptz NOT NULL DEFAULT now(),
  UNIQUE (aviso_id, user_id)
);

GRANT SELECT, INSERT, DELETE ON public.avisos_lecturas TO authenticated;
GRANT ALL ON public.avisos_lecturas TO service_role;
ALTER TABLE public.avisos_lecturas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "User own lecturas" ON public.avisos_lecturas
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Managers read lecturas" ON public.avisos_lecturas
  FOR SELECT TO authenticated
  USING (public.can_manage_avisos(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_lecturas_aviso ON public.avisos_lecturas(aviso_id);
CREATE INDEX IF NOT EXISTS idx_lecturas_user ON public.avisos_lecturas(user_id);

-- REACCIONES
CREATE TABLE IF NOT EXISTS public.avisos_reacciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aviso_id uuid NOT NULL REFERENCES public.avisos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (aviso_id, user_id, emoji)
);

GRANT SELECT, INSERT, DELETE ON public.avisos_reacciones TO authenticated;
GRANT ALL ON public.avisos_reacciones TO service_role;
ALTER TABLE public.avisos_reacciones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth read reacciones" ON public.avisos_reacciones
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "User own reacciones" ON public.avisos_reacciones
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_reacciones_aviso ON public.avisos_reacciones(aviso_id);

-- PUSH SUBSCRIPTIONS
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "User own push subs" ON public.push_subscriptions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Managers read push subs" ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (public.can_manage_avisos(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_push_user ON public.push_subscriptions(user_id);

ALTER PUBLICATION supabase_realtime ADD TABLE public.avisos;
ALTER PUBLICATION supabase_realtime ADD TABLE public.avisos_reacciones;
