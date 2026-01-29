-- Crear tabla para precios escalonados de torneos (early bird pricing)
CREATE TABLE public.precios_inscripcion (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  torneo_id UUID NOT NULL REFERENCES public.torneos(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  monto INTEGER NOT NULL,
  fecha_inicio TIMESTAMP WITH TIME ZONE NOT NULL,
  fecha_fin TIMESTAMP WITH TIME ZONE NOT NULL,
  stripe_price_id TEXT,
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Habilitar RLS
ALTER TABLE public.precios_inscripcion ENABLE ROW LEVEL SECURITY;

-- Políticas: todos pueden ver, solo admins pueden gestionar
CREATE POLICY "Precios visibles para todos"
ON public.precios_inscripcion
FOR SELECT
USING (true);

CREATE POLICY "Admins pueden insertar precios"
ON public.precios_inscripcion
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'ADMIN'::app_role));

CREATE POLICY "Admins pueden actualizar precios"
ON public.precios_inscripcion
FOR UPDATE
USING (has_role(auth.uid(), 'ADMIN'::app_role));

CREATE POLICY "Admins pueden eliminar precios"
ON public.precios_inscripcion
FOR DELETE
USING (has_role(auth.uid(), 'ADMIN'::app_role));

-- Índice para búsquedas por torneo y fecha
CREATE INDEX idx_precios_inscripcion_torneo_fecha ON public.precios_inscripcion(torneo_id, fecha_inicio, fecha_fin);