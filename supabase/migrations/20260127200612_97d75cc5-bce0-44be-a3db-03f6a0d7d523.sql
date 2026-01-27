-- Add email column to equipos table with default for existing records
ALTER TABLE public.equipos ADD COLUMN email text NOT NULL DEFAULT '';