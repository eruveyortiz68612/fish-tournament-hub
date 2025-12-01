-- Agregar campo para cerrar registro de capturas
ALTER TABLE torneos 
ADD COLUMN cerrado_capturas boolean DEFAULT false;

-- Actualizar política de INSERT en capturas para verificar cerrado_capturas
DROP POLICY IF EXISTS "Authenticated users can create capturas" ON capturas;

CREATE POLICY "Authenticated users can create capturas"
ON capturas
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM torneos
    WHERE torneos.id = capturas.torneo_id
      AND torneos.finalizado = false
      AND torneos.cerrado_capturas = false
  )
);