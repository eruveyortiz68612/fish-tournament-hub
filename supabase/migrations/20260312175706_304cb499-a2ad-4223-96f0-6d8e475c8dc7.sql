
-- Enum for tournament modality
CREATE TYPE public.modalidad_torneo AS ENUM ('MARLIN', 'JUNIOR', 'SABALO');

-- Add modalidad column to torneos with default MARLIN for existing data
ALTER TABLE public.torneos ADD COLUMN modalidad public.modalidad_torneo NOT NULL DEFAULT 'MARLIN';

-- Add modalidad_participacion to inscripciones (muro/lancha for Junior)
ALTER TABLE public.inscripciones ADD COLUMN modalidad_participacion TEXT;
