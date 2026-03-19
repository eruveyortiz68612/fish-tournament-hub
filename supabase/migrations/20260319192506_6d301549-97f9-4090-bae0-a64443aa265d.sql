ALTER TABLE public.movimientos_bancarios ADD COLUMN IF NOT EXISTS stp_id text;
ALTER TABLE public.movimientos_bancarios ADD COLUMN IF NOT EXISTS tipo_movimiento text DEFAULT 'EGRESO';

COMMENT ON COLUMN public.movimientos_bancarios.stp_id IS 'ID o clave de rastreo de STP para mapear transacciones';
COMMENT ON COLUMN public.movimientos_bancarios.tipo_movimiento IS 'EGRESO o ABONO para distinguir salidas vs entradas';