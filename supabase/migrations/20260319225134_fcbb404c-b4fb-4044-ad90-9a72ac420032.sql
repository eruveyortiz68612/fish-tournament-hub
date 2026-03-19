-- Delete duplicate ingresos, keeping only the earliest one per referencia+tipo
DELETE FROM ingresos
WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY referencia, tipo ORDER BY created_at ASC) as rn
    FROM ingresos
    WHERE referencia IS NOT NULL
  ) sub
  WHERE rn > 1
);

-- Add unique constraint to prevent future duplicates
ALTER TABLE ingresos ADD CONSTRAINT ingresos_referencia_tipo_unique UNIQUE (referencia, tipo);