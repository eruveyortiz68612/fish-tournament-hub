-- Create cuentas_por_cobrar table
CREATE TABLE IF NOT EXISTS public.cuentas_por_cobrar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  torneo_id UUID NOT NULL REFERENCES public.torneos(id),
  concepto TEXT NOT NULL,
  monto INTEGER NOT NULL,
  deudor TEXT NOT NULL,
  fecha_programada DATE NOT NULL,
  fecha_cobrado TIMESTAMP WITH TIME ZONE,
  estado TEXT NOT NULL DEFAULT 'PENDIENTE',
  referencia TEXT,
  comprobante_url TEXT,
  notas TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID NOT NULL
);

-- Enable RLS
ALTER TABLE public.cuentas_por_cobrar ENABLE ROW LEVEL SECURITY;

-- RLS policies for cuentas_por_cobrar
CREATE POLICY "Admins and Finanzas can view cuentas_por_cobrar"
  ON public.cuentas_por_cobrar
  FOR SELECT
  USING (has_role(auth.uid(), 'ADMIN'::app_role) OR has_role(auth.uid(), 'FINANZAS'::app_role));

CREATE POLICY "Admins and Finanzas can insert cuentas_por_cobrar"
  ON public.cuentas_por_cobrar
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'ADMIN'::app_role) OR has_role(auth.uid(), 'FINANZAS'::app_role));

CREATE POLICY "Admins and Finanzas can update cuentas_por_cobrar"
  ON public.cuentas_por_cobrar
  FOR UPDATE
  USING (has_role(auth.uid(), 'ADMIN'::app_role) OR has_role(auth.uid(), 'FINANZAS'::app_role));

CREATE POLICY "Admins can delete cuentas_por_cobrar"
  ON public.cuentas_por_cobrar
  FOR DELETE
  USING (has_role(auth.uid(), 'ADMIN'::app_role));