
-- Rename Marlin billfish pollas to reflect Marlín Azul naming
UPDATE public.pollas SET nombre = 'Marlín Azul Mini' WHERE id = 'eeedec0b-cf02-4bc3-93d7-1e860d2b9cfd';
UPDATE public.pollas SET nombre = 'Marlín Azul Media' WHERE id = 'c58d16f6-3f66-4aa3-a90a-f24f6e8c570b';
UPDATE public.pollas SET nombre = 'Marlín Azul Mamastrosa' WHERE id = 'efca9caa-9a08-4c21-8fbf-0f6f11a56d47';

-- Insert new Master polla (monto = 0, admin definirá precio)
INSERT INTO public.pollas (nombre, descripcion, monto, modalidad, activa, requiere_id)
VALUES ('Marlín Azul Master', 'Categoría por mayor peso del Marlín Azul (nivel Master)', 0, 'MARLIN', true, 'c58d16f6-3f66-4aa3-a90a-f24f6e8c570b');

-- Update Mamastrosa prerequisite: requires Master (which requires Media, which requires Mini)
UPDATE public.pollas
   SET requiere_id = (SELECT id FROM public.pollas WHERE nombre = 'Marlín Azul Master' LIMIT 1)
 WHERE id = 'efca9caa-9a08-4c21-8fbf-0f6f11a56d47';

-- Deactivate Atún Aleta Amarilla (now consolidated into Especies Varias)
UPDATE public.pollas SET activa = false WHERE id = 'a39d0b55-e818-4ced-b4d0-77e9cf2233ce';

-- Update Especies Varias description
UPDATE public.pollas
   SET descripcion = 'Mayor peso de Atún, Dorado o Wahoo (no acumulable, sin peso mínimo)'
 WHERE id = '46b0c779-d54c-480d-a4fa-8b7dd05abc18';

-- Recalculate existing MARLIN captures under new 2026 rules
-- LIBERACION: Marlín Azul=300, Pez Vela=100, others=0, TAG +10
UPDATE public.capturas c
   SET puntos = CASE
     WHEN LOWER(c.especie) LIKE '%marlin azul%' OR LOWER(c.especie) LIKE '%marlín azul%' THEN 300
     WHEN LOWER(c.especie) LIKE '%pez vela%' OR LOWER(c.especie) LIKE '%sailfish%' THEN 100
     ELSE 0
   END + CASE WHEN c.tag THEN 10 ELSE 0 END
  FROM public.torneos t
 WHERE c.torneo_id = t.id
   AND t.modalidad = 'MARLIN'
   AND c.tipo = 'LIBERACION';

-- PESAJE MARLIN: puntos = 0 (ranking se hace por peso_kg via Pollas)
UPDATE public.capturas c
   SET puntos = 0
  FROM public.torneos t
 WHERE c.torneo_id = t.id
   AND t.modalidad = 'MARLIN'
   AND c.tipo = 'PESAJE';
