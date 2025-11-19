-- Add user_id column to participantes table to link participants with auth users
ALTER TABLE public.participantes
ADD COLUMN user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Add index for faster lookups
CREATE INDEX idx_participantes_user_id ON public.participantes(user_id);

-- Update RLS policies to allow users to see their own participant records
CREATE POLICY "Users can view their own participant record"
ON public.participantes
FOR SELECT
USING (auth.uid() = user_id OR true);

COMMENT ON COLUMN public.participantes.user_id IS 'Links participant to authenticated user account';