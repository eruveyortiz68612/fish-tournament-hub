
-- Agregar columna stripe_price_id a la tabla pollas
ALTER TABLE pollas ADD COLUMN IF NOT EXISTS stripe_price_id text;
