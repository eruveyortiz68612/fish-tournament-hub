
-- Tabla de anuncios in-app
CREATE TABLE public.anuncios_inapp (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo text NOT NULL CHECK (tipo IN ('logo','promo','anuncio','modal')),
  titulo text NOT NULL,
  descripcion text,
  imagen_url text,
  cta_texto text,
  cta_url text,
  sponsor_id uuid REFERENCES public.sponsors(id) ON DELETE SET NULL,
  nivel_patrocinio text CHECK (nivel_patrocinio IN ('diamante','oro','plata','bronce')),
  ubicaciones text[] NOT NULL DEFAULT '{}',
  fecha_inicio timestamptz NOT NULL DEFAULT now(),
  fecha_fin timestamptz NOT NULL,
  prioridad int NOT NULL DEFAULT 0,
  activo boolean NOT NULL DEFAULT true,
  impresiones int NOT NULL DEFAULT 0,
  clicks int NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_anuncios_inapp_vigencia ON public.anuncios_inapp (activo, fecha_inicio, fecha_fin);
CREATE INDEX idx_anuncios_inapp_ubicaciones ON public.anuncios_inapp USING GIN (ubicaciones);

ALTER TABLE public.anuncios_inapp ENABLE ROW LEVEL SECURITY;

-- Cualquiera puede ver anuncios activos y vigentes
CREATE POLICY "Anuncios activos visibles para todos"
ON public.anuncios_inapp
FOR SELECT
USING (activo = true AND now() BETWEEN fecha_inicio AND fecha_fin);

-- Marketing y Admin ven todo (incluso programados/expirados)
CREATE POLICY "Marketing y Admin ven todos los anuncios"
ON public.anuncios_inapp
FOR SELECT
USING (has_role(auth.uid(), 'MARKETING'::app_role) OR has_role(auth.uid(), 'ADMIN'::app_role));

CREATE POLICY "Marketing y Admin pueden insertar anuncios"
ON public.anuncios_inapp
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'MARKETING'::app_role) OR has_role(auth.uid(), 'ADMIN'::app_role));

CREATE POLICY "Marketing y Admin pueden actualizar anuncios"
ON public.anuncios_inapp
FOR UPDATE
USING (has_role(auth.uid(), 'MARKETING'::app_role) OR has_role(auth.uid(), 'ADMIN'::app_role));

CREATE POLICY "Marketing y Admin pueden eliminar anuncios"
ON public.anuncios_inapp
FOR DELETE
USING (has_role(auth.uid(), 'MARKETING'::app_role) OR has_role(auth.uid(), 'ADMIN'::app_role));

CREATE TRIGGER set_anuncios_inapp_updated_at
BEFORE UPDATE ON public.anuncios_inapp
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RPC para incrementar impresiones (sin permisos UPDATE)
CREATE OR REPLACE FUNCTION public.increment_anuncio_impresion(_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.anuncios_inapp SET impresiones = impresiones + 1 WHERE id = _id;
$$;

CREATE OR REPLACE FUNCTION public.increment_anuncio_click(_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.anuncios_inapp SET clicks = clicks + 1 WHERE id = _id;
$$;

GRANT EXECUTE ON FUNCTION public.increment_anuncio_impresion(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_anuncio_click(uuid) TO anon, authenticated;
