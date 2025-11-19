-- Habilitar realtime para la tabla equipos
ALTER TABLE public.equipos REPLICA IDENTITY FULL;

-- Agregar la tabla equipos a la publicación de realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.equipos;