-- Create notifications table for in-app notifications
CREATE TABLE public.notificaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  equipo_id uuid REFERENCES equipos(id) ON DELETE CASCADE,
  tipo text NOT NULL, -- 'rechazo_captura', 'rechazo_inscripcion', 'rechazo_polla', 'aprobacion', etc.
  titulo text NOT NULL,
  mensaje text NOT NULL,
  leida boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notificaciones ENABLE ROW LEVEL SECURITY;

-- Users can view notifications for their team
CREATE POLICY "Users can view their team notifications"
ON public.notificaciones FOR SELECT
USING (
  user_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM participantes p
    WHERE p.equipo_id = notificaciones.equipo_id
    AND p.user_id = auth.uid()
  )
);

-- Users can update (mark as read) their notifications
CREATE POLICY "Users can update their team notifications"
ON public.notificaciones FOR UPDATE
USING (
  user_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM participantes p
    WHERE p.equipo_id = notificaciones.equipo_id
    AND p.user_id = auth.uid()
  )
);

-- Staff can insert notifications
CREATE POLICY "Staff can insert notifications"
ON public.notificaciones FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'ADMIN') OR
  has_role(auth.uid(), 'FINANZAS') OR
  has_role(auth.uid(), 'JUEZ') OR
  has_role(auth.uid(), 'OPERACIONES')
);

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notificaciones;