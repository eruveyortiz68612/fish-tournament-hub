-- Create function for updating timestamps if not exists
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create beneficiarios table for storing recipient bank accounts
CREATE TABLE public.beneficiarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alias TEXT NOT NULL,
  nombre_completo TEXT NOT NULL,
  banco TEXT NOT NULL,
  clabe TEXT NOT NULL CHECK (length(clabe) = 18 AND clabe ~ '^[0-9]+$'),
  rfc TEXT,
  email TEXT,
  telefono TEXT,
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID NOT NULL,
  CONSTRAINT beneficiarios_alias_unique UNIQUE (alias)
);

-- Enable RLS
ALTER TABLE public.beneficiarios ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Only ADMIN and FINANZAS can manage beneficiarios
CREATE POLICY "Admins y Finanzas pueden ver beneficiarios"
ON public.beneficiarios
FOR SELECT
USING (has_role(auth.uid(), 'ADMIN'::app_role) OR has_role(auth.uid(), 'FINANZAS'::app_role));

CREATE POLICY "Admins y Finanzas pueden crear beneficiarios"
ON public.beneficiarios
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'ADMIN'::app_role) OR has_role(auth.uid(), 'FINANZAS'::app_role));

CREATE POLICY "Admins y Finanzas pueden actualizar beneficiarios"
ON public.beneficiarios
FOR UPDATE
USING (has_role(auth.uid(), 'ADMIN'::app_role) OR has_role(auth.uid(), 'FINANZAS'::app_role));

CREATE POLICY "Solo Admins pueden eliminar beneficiarios"
ON public.beneficiarios
FOR DELETE
USING (has_role(auth.uid(), 'ADMIN'::app_role));

-- Trigger for updated_at
CREATE TRIGGER update_beneficiarios_updated_at
BEFORE UPDATE ON public.beneficiarios
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();