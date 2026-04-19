

## Plan: Eliminar duplicados de equipos y prevenir futuras duplicaciones

### Diagnóstico

Se confirmaron duplicados reales en `equipos` causados por la combinación de:
1. El error de recursión RLS en `participantes` (ya corregido) que hacía fallar el flujo después de crear el equipo.
2. El usuario reintentaba clic en "Pagar" → se creaba un nuevo equipo cada vez (sin participantes ni inscripción).
3. No existe ninguna restricción de unicidad ni guarda contra doble-clic.

**Datos actuales:**
- "Máximo barradas barragan": **4 filas, 4 huérfanas** (sin inscripción ni participantes ni capturas) → eliminar las 4 y permitir que el usuario reintente limpio.
- "María Paula Gamboa Toledo": **2 filas, 2 huérfanas** → eliminar ambas.
- "Julián Martinez Gutierrez": **2 filas, ambas con inscripción real** (una PENDIENTE_PAGO stripe, otra EN_REVISION transferencia). Es un reintento legítimo del usuario; conservar la EN_REVISION (más reciente, con comprobante) y eliminar la PENDIENTE_PAGO + su equipo.

### Cambios

**1. Migración SQL** — limpieza + protecciones futuras:
- Eliminar los 4 equipos huérfanos de "Máximo" (no tienen inscripciones, participantes ni capturas asociadas).
- Eliminar los 2 equipos huérfanos de "María Paula".
- Eliminar la inscripción `PENDIENTE_PAGO` de Julián (id `bafc1e60-…`) y su equipo `56b1a22d-…` (conservar el flujo EN_REVISION posterior).
- Crear índice único parcial `uniq_equipo_pendiente_por_torneo` que evite que un mismo equipo (mismo `equipo_id`) tenga 2 inscripciones simultáneas en estados activos. Ya existe el de `PAGADO`; agregar uno para `PENDIENTE_PAGO` + `EN_REVISION` por equipo+torneo.

**2. `src/pages/Inscripcion.tsx`** — guarda contra doble-submit:
- Usar un `useRef<boolean>(false)` como `submittingRef` para bloquear de inmediato (no esperar a re-render del state).
- Verificar al inicio de `handleMetodoPagoSubmit`: si `submittingRef.current` → return.
- Establecer `submittingRef.current = true` antes de cualquier insert; resetear en `finally`.
- Antes de crear el equipo, verificar si ya existe uno reciente (último 1 minuto) para este `user.id` con el mismo `nombre` → reutilizarlo en lugar de crear duplicado.

**3. `src/components/inscripcion/MetodoPagoSelection.tsx`** — refuerzo UI:
- Asegurar que el botón "Pagar" se deshabilite con `disabled={loading}` (ya debería estarlo, verificar).

### Detalles técnicos

**Tabla equipos**: no hay columna `user_id` directa. Para detectar duplicados recientes se usará join con `participantes` filtrando por `user_id = auth.uid()` y `created_at > now() - 1 minute`.

**Migración (resumen):**
```sql
-- Limpieza: orphan equipos (sin inscripción ni participantes ni capturas)
DELETE FROM equipos WHERE id IN (
  '3b5ceb86-793a-4f64-9f87-713df1ef7836', '41652d5a-7bb5-44d0-8b2d-54f0e309c569',
  'c4b7420a-d5e1-4c25-8f8f-bc831ec2a11e', '81e57db8-d8c8-46e5-b870-1067431901a1',
  'b9c5e689-a5dc-4277-8b4c-d3a3765cbdb5', '3d0d6f7e-18c6-4261-ae65-992b238216fc'
);

-- Limpieza Julián: borrar inscripción PENDIENTE_PAGO + sus participantes + equipo
DELETE FROM inscripcion_pollas WHERE inscripcion_id = 'bafc1e60-90ea-44d0-acce-d6dbce1662c8';
DELETE FROM inscripciones WHERE id = 'bafc1e60-90ea-44d0-acce-d6dbce1662c8';
DELETE FROM participantes WHERE equipo_id = '56b1a22d-479f-40b5-973d-830989a78db0';
DELETE FROM equipos WHERE id = '56b1a22d-479f-40b5-973d-830989a78db0';

-- Constraint: máximo una inscripción activa (PENDIENTE_PAGO/EN_REVISION) por equipo+torneo
CREATE UNIQUE INDEX uniq_inscripcion_activa_por_equipo_torneo
ON inscripciones (equipo_id, torneo_id)
WHERE estado_pago IN ('PENDIENTE_PAGO', 'EN_REVISION');
```

### Resultado esperado

- Listado en `/equipos` muestra cada participante una sola vez.
- Si un usuario hace doble-clic en "Pagar", solo se crea un equipo.
- Si el usuario reintenta dentro del primer minuto, se reusa el equipo recién creado en vez de duplicar.
- A nivel BD, una segunda inscripción activa para el mismo equipo+torneo será rechazada.

