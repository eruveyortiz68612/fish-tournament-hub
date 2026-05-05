
ALTER TABLE public.ingresos
  ADD COLUMN IF NOT EXISTS monto_bruto integer,
  ADD COLUMN IF NOT EXISTS stripe_fee integer,
  ADD COLUMN IF NOT EXISTS monto_neto integer,
  ADD COLUMN IF NOT EXISTS stripe_charge_id text,
  ADD COLUMN IF NOT EXISTS stripe_balance_transaction_id text,
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id text,
  ADD COLUMN IF NOT EXISTS stripe_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS stripe_payout_id text,
  ADD COLUMN IF NOT EXISTS stripe_payout_status text,
  ADD COLUMN IF NOT EXISTS stripe_payout_arrival_date date,
  ADD COLUMN IF NOT EXISTS stripe_last_synced_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_ingresos_stripe_charge ON public.ingresos(stripe_charge_id);
CREATE INDEX IF NOT EXISTS idx_ingresos_stripe_pi ON public.ingresos(stripe_payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_ingresos_stripe_payout_status ON public.ingresos(stripe_payout_status);
