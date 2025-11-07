
-- Agregar costo de inscripción a torneos y stripe_price_id
ALTER TABLE torneos ADD COLUMN IF NOT EXISTS costo_inscripcion integer NOT NULL DEFAULT 2000;
ALTER TABLE torneos ADD COLUMN IF NOT EXISTS stripe_price_id text;

COMMENT ON COLUMN torneos.costo_inscripcion IS 'Costo base de inscripción al torneo en centavos';
