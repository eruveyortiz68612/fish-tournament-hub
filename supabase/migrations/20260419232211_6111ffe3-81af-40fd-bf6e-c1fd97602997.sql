-- Tabla de auditoría de reembolsos
CREATE TABLE public.reembolsos_log (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  payment_intent text NOT NULL,
  refund_id text NOT NULL,
  monto integer NOT NULL,
  inscripcion_id uuid REFERENCES public.inscripciones(id) ON DELETE SET NULL,
  equipo_nombre text,
  motivo text NOT NULL,
  reason_stripe text NOT NULL,
  procesado_por uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_reembolsos_log_payment_intent ON public.reembolsos_log(payment_intent);
CREATE INDEX idx_reembolsos_log_inscripcion ON public.reembolsos_log(inscripcion_id);
CREATE INDEX idx_reembolsos_log_created_at ON public.reembolsos_log(created_at DESC);

ALTER TABLE public.reembolsos_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins y Finanzas pueden ver reembolsos"
  ON public.reembolsos_log
  FOR SELECT
  USING (has_role(auth.uid(), 'ADMIN'::app_role) OR has_role(auth.uid(), 'FINANZAS'::app_role));

CREATE POLICY "Admins y Finanzas pueden crear reembolsos"
  ON public.reembolsos_log
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'ADMIN'::app_role) OR has_role(auth.uid(), 'FINANZAS'::app_role));

-- Soft-delete de ingresos reembolsados
ALTER TABLE public.ingresos
  ADD COLUMN reembolsado_at timestamp with time zone;

CREATE INDEX idx_ingresos_reembolsado_at ON public.ingresos(reembolsado_at) WHERE reembolsado_at IS NULL;