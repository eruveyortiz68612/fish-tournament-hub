# Plan: mostrar todos los inscritos en /pollas

## Problema

En `/pollas`, un pescador (rol no-staff) sólo ve "1 inscrito" — el suyo — aunque haya más equipos/pescadores inscritos a la misma polla. Staff sí ve a todos.

**Causa raíz (confirmada en la BD):** las políticas RLS de `inscripcion_pollas` y `participantes` sólo permiten a un pescador leer filas de **su propio equipo**. La consulta del leaderboard en `src/pages/Pollas.tsx` (líneas 228-240 y 341-346) golpea esas tablas directamente, así que devuelve únicamente sus propios datos.

No es un bug de UI ni del fetch: es permisos.

## Solución

Exponer los datos mínimos necesarios para los leaderboards de pollas mediante dos funciones `SECURITY DEFINER` en Postgres. No tocamos las políticas RLS existentes (mantienen la privacidad de datos sensibles de participantes / inscripciones).

### 1. Migración SQL

Crear dos funciones, ambas `STABLE SECURITY DEFINER` con `search_path = public`, y `GRANT EXECUTE ... TO authenticated`:

- `public.get_pollas_inscritos(p_torneo_id uuid)` → devuelve, por cada `inscripcion_pollas` activa cuyo `inscripciones.estado_pago = 'PAGADO'` y `torneo_id = p_torneo_id`, los campos:
  `polla_id, aporte, equipo_id, equipo_nombre, equipo_capitan, equipo_logo_url`.

- `public.get_pollas_participantes(p_torneo_id uuid)` → devuelve sólo `id, nombre, equipo_id` de cada participante cuyo equipo tenga una inscripción `PAGADO` en `p_torneo_id`. (No expone email, teléfono ni demás PII.)

Estas funciones son seguras: sólo entregan datos que ya son públicos en el contexto del torneo (nombre de equipo, nombre del pescador, monto aportado a polla) y requieren usuario autenticado.

### 2. Cambios en `src/pages/Pollas.tsx`

- Reemplazar la query directa a `inscripcion_pollas` (línea 228) por `supabase.rpc('get_pollas_inscritos', { p_torneo_id: torneo.id })` y mapear el resultado plano al shape actual (`{ polla_id, aporte, inscripcion: { equipo_id, equipo: { id, nombre, capitan, logo_url } } }`) para no tocar el resto de `buildMarlinLeaderboards` / `buildSabaloLeaderboards`.
- Reemplazar la query a `participantes` (línea 341) por `supabase.rpc('get_pollas_participantes', { p_torneo_id: torneo.id })`.
- Eliminar el filtro implícito por torneo en el código (ya lo hace la RPC).

### 3. Lo que NO cambia

- `checkAccess` (sigue usando `participantes` del propio usuario — ya funciona).
- `MejorarPollasModal` y flujo de pago.
- Políticas RLS actuales.
- Tablas, columnas, otros endpoints.

## Resultado esperado

Un pescador en `/pollas` verá el conteo y la lista completa de equipos/pescadores inscritos a cada polla del torneo activo, igual que staff.
