
CREATE TABLE public.premios_config (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  titulo TEXT NOT NULL DEFAULT 'Premios',
  descripcion TEXT,
  imagen_url TEXT,
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id)
);

GRANT SELECT ON public.premios_config TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.premios_config TO authenticated;
GRANT ALL ON public.premios_config TO service_role;

ALTER TABLE public.premios_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Premios visibles para todos"
ON public.premios_config FOR SELECT
USING (true);

CREATE POLICY "Marketing y Admin gestionan premios"
ON public.premios_config FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'MARKETING') OR public.has_role(auth.uid(), 'ADMIN'))
WITH CHECK (public.has_role(auth.uid(), 'MARKETING') OR public.has_role(auth.uid(), 'ADMIN'));

CREATE TRIGGER update_premios_config_updated_at
BEFORE UPDATE ON public.premios_config
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.premios_config (titulo, descripcion) VALUES ('Premios del Torneo', 'Conoce los premios en efectivo del torneo.');
