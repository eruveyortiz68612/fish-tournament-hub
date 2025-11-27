-- Add comprobante_url field to ingresos table
ALTER TABLE public.ingresos 
ADD COLUMN IF NOT EXISTS comprobante_url TEXT;

-- Create storage bucket for financial documents (comprobantes)
INSERT INTO storage.buckets (id, name, public)
VALUES ('comprobantes', 'comprobantes', false)
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for comprobantes bucket
CREATE POLICY "Authenticated users can upload comprobantes"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'comprobantes');

CREATE POLICY "Authenticated users can view their comprobantes"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'comprobantes');

CREATE POLICY "Authenticated users can delete their comprobantes"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'comprobantes');

-- Create pagos table for payment tracking
CREATE TABLE IF NOT EXISTS public.pagos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  concepto TEXT NOT NULL,
  monto NUMERIC NOT NULL,
  beneficiario TEXT NOT NULL,
  cuenta_destino TEXT,
  referencia TEXT,
  estado TEXT NOT NULL DEFAULT 'PENDIENTE',
  comprobante_url TEXT,
  fecha_programada DATE NOT NULL,
  fecha_ejecutado TIMESTAMP WITH TIME ZONE,
  torneo_id UUID REFERENCES public.torneos(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID NOT NULL,
  notas TEXT
);

-- Enable RLS on pagos table
ALTER TABLE public.pagos ENABLE ROW LEVEL SECURITY;

-- RLS policies for pagos
CREATE POLICY "Admins and Finanzas can view pagos"
ON public.pagos FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'ADMIN'::app_role) OR 
  has_role(auth.uid(), 'FINANZAS'::app_role)
);

CREATE POLICY "Admins and Finanzas can insert pagos"
ON public.pagos FOR INSERT TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'ADMIN'::app_role) OR 
  has_role(auth.uid(), 'FINANZAS'::app_role)
);

CREATE POLICY "Admins and Finanzas can update pagos"
ON public.pagos FOR UPDATE TO authenticated
USING (
  has_role(auth.uid(), 'ADMIN'::app_role) OR 
  has_role(auth.uid(), 'FINANZAS'::app_role)
);

CREATE POLICY "Admins can delete pagos"
ON public.pagos FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'ADMIN'::app_role));