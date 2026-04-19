-- 1. Limpieza: equipos huérfanos de Máximo y María Paula
DELETE FROM public.equipos WHERE id IN (
  '3b5ceb86-793a-4f64-9f87-713df1ef7836',
  '41652d5a-7bb5-44d0-8b2d-54f0e309c569',
  'c4b7420a-d5e1-4c25-8f8f-bc831ec2a11e',
  '81e57db8-d8c8-46e5-b870-1067431901a1',
  'b9c5e689-a5dc-4277-8b4c-d3a3765cbdb5',
  '3d0d6f7e-18c6-4261-ae65-992b238216fc'
);

-- 2. Limpieza Julián: eliminar inscripción PENDIENTE_PAGO y su equipo
DELETE FROM public.inscripcion_pollas WHERE inscripcion_id = 'bafc1e60-90ea-44d0-acce-d6dbce1662c8';
DELETE FROM public.inscripciones WHERE id = 'bafc1e60-90ea-44d0-acce-d6dbce1662c8';
DELETE FROM public.participantes WHERE equipo_id = '56b1a22d-479f-40b5-973d-830989a78db0';
DELETE FROM public.equipos WHERE id = '56b1a22d-479f-40b5-973d-830989a78db0';

-- 3. Índice único parcial: solo una inscripción activa por equipo+torneo
CREATE UNIQUE INDEX IF NOT EXISTS uniq_inscripcion_activa_por_equipo_torneo
ON public.inscripciones (equipo_id, torneo_id)
WHERE estado_pago IN ('PENDIENTE_PAGO', 'EN_REVISION');