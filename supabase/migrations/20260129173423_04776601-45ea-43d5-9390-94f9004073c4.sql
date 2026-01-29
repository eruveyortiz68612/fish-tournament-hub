-- Add cierre_inscripciones column to torneos table
-- This will store the deadline datetime after which registrations are blocked
ALTER TABLE public.torneos 
ADD COLUMN cierre_inscripciones timestamp with time zone DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.torneos.cierre_inscripciones IS 'Deadline for registrations. After this datetime, no new inscriptions or polla purchases are allowed.';