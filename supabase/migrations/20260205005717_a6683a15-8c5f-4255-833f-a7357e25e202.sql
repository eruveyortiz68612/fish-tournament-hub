-- Crear tabla de cuentas bancarias
CREATE TABLE public.cuentas_bancarias (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nombre TEXT NOT NULL,
  banco TEXT NOT NULL,
  clabe TEXT NOT NULL CHECK (length(clabe) = 18),
  tipo TEXT NOT NULL DEFAULT 'CHEQUES' CHECK (tipo IN ('CHEQUES', 'AHORRO')),
  saldo_actual INTEGER DEFAULT 0,
  belvo_link_id TEXT,
  ultima_sincronizacion TIMESTAMP WITH TIME ZONE,
  activa BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Crear tabla de movimientos bancarios
CREATE TABLE public.movimientos_bancarios (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cuenta_bancaria_id UUID NOT NULL REFERENCES public.cuentas_bancarias(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  concepto TEXT NOT NULL,
  referencia TEXT,
  monto INTEGER NOT NULL,
  saldo INTEGER,
  belvo_transaction_id TEXT,
  conciliado BOOLEAN DEFAULT false,
  registro_conciliado_id UUID,
  registro_conciliado_tipo TEXT CHECK (registro_conciliado_tipo IN ('ingreso', 'gasto', 'pago', 'cuenta_por_cobrar')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Crear tabla de transferencias SPEI
CREATE TABLE public.transferencias_spei (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cuenta_origen_id UUID NOT NULL REFERENCES public.cuentas_bancarias(id),
  beneficiario_nombre TEXT NOT NULL,
  beneficiario_clabe TEXT NOT NULL CHECK (length(beneficiario_clabe) = 18),
  monto INTEGER NOT NULL CHECK (monto > 0),
  concepto TEXT NOT NULL,
  referencia_numerica TEXT,
  estado TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'PROCESANDO', 'COMPLETADA', 'FALLIDA')),
  belvo_payment_id TEXT,
  error_mensaje TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  executed_at TIMESTAMP WITH TIME ZONE
);

-- Habilitar RLS en todas las tablas
ALTER TABLE public.cuentas_bancarias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimientos_bancarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transferencias_spei ENABLE ROW LEVEL SECURITY;

-- Políticas para cuentas_bancarias
CREATE POLICY "Admins y Finanzas pueden ver cuentas bancarias"
  ON public.cuentas_bancarias
  FOR SELECT
  USING (has_role(auth.uid(), 'ADMIN') OR has_role(auth.uid(), 'FINANZAS'));

CREATE POLICY "Admins y Finanzas pueden insertar cuentas bancarias"
  ON public.cuentas_bancarias
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'ADMIN') OR has_role(auth.uid(), 'FINANZAS'));

CREATE POLICY "Admins y Finanzas pueden actualizar cuentas bancarias"
  ON public.cuentas_bancarias
  FOR UPDATE
  USING (has_role(auth.uid(), 'ADMIN') OR has_role(auth.uid(), 'FINANZAS'));

CREATE POLICY "Solo Admins pueden eliminar cuentas bancarias"
  ON public.cuentas_bancarias
  FOR DELETE
  USING (has_role(auth.uid(), 'ADMIN'));

-- Políticas para movimientos_bancarios
CREATE POLICY "Admins y Finanzas pueden ver movimientos bancarios"
  ON public.movimientos_bancarios
  FOR SELECT
  USING (has_role(auth.uid(), 'ADMIN') OR has_role(auth.uid(), 'FINANZAS'));

CREATE POLICY "Admins y Finanzas pueden insertar movimientos bancarios"
  ON public.movimientos_bancarios
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'ADMIN') OR has_role(auth.uid(), 'FINANZAS'));

CREATE POLICY "Admins y Finanzas pueden actualizar movimientos bancarios"
  ON public.movimientos_bancarios
  FOR UPDATE
  USING (has_role(auth.uid(), 'ADMIN') OR has_role(auth.uid(), 'FINANZAS'));

-- Políticas para transferencias_spei
CREATE POLICY "Admins y Finanzas pueden ver transferencias SPEI"
  ON public.transferencias_spei
  FOR SELECT
  USING (has_role(auth.uid(), 'ADMIN') OR has_role(auth.uid(), 'FINANZAS'));

CREATE POLICY "Admins y Finanzas pueden crear transferencias SPEI"
  ON public.transferencias_spei
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'ADMIN') OR has_role(auth.uid(), 'FINANZAS'));

CREATE POLICY "Admins y Finanzas pueden actualizar transferencias SPEI"
  ON public.transferencias_spei
  FOR UPDATE
  USING (has_role(auth.uid(), 'ADMIN') OR has_role(auth.uid(), 'FINANZAS'));

-- Trigger para updated_at en cuentas_bancarias
CREATE TRIGGER update_cuentas_bancarias_updated_at
  BEFORE UPDATE ON public.cuentas_bancarias
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Índices para mejor rendimiento
CREATE INDEX idx_movimientos_cuenta ON public.movimientos_bancarios(cuenta_bancaria_id);
CREATE INDEX idx_movimientos_fecha ON public.movimientos_bancarios(fecha);
CREATE INDEX idx_movimientos_conciliado ON public.movimientos_bancarios(conciliado);
CREATE INDEX idx_transferencias_cuenta ON public.transferencias_spei(cuenta_origen_id);
CREATE INDEX idx_transferencias_estado ON public.transferencias_spei(estado);