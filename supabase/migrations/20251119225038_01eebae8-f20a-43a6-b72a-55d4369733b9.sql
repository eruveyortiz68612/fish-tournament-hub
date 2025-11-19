-- Crear bucket para capturas
INSERT INTO storage.buckets (id, name, public)
VALUES ('capturas', 'capturas', true);

-- Policy para que usuarios autenticados puedan subir archivos
CREATE POLICY "Authenticated users can upload capture media"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'capturas');

-- Policy para que todos puedan ver las capturas (bucket público)
CREATE POLICY "Anyone can view capture media"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'capturas');

-- Policy para que el dueño pueda actualizar sus archivos
CREATE POLICY "Users can update their own capture media"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'capturas' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Policy para que el dueño pueda eliminar sus archivos
CREATE POLICY "Users can delete their own capture media"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'capturas' AND auth.uid()::text = (storage.foldername(name))[1]);