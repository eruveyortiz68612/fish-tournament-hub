ALTER TABLE public.pollas ADD COLUMN IF NOT EXISTS modalidad text NOT NULL DEFAULT 'MARLIN';

UPDATE public.pollas SET modalidad = 'MARLIN' WHERE modalidad IS NULL OR modalidad = '';

INSERT INTO public.pollas (nombre, descripcion, monto, activa, modalidad)
SELECT 'Polla', 'Polla del torneo Sábalo', 0, true, 'SABALO'
WHERE NOT EXISTS (
  SELECT 1 FROM public.pollas WHERE modalidad = 'SABALO'
);