## Objetivo

Que los roles **OPERACIONES** y **MARKETING** puedan ver la pestaña "Equipos" y la lista de participantes inscritos (solo consulta, sin reembolsos ni acciones de admin).

## Cambios

### 1. `src/pages/Equipos.tsx`
- Agregar `"OPERACIONES"` y `"MARKETING"` al array `allowedRoles` del `checkAccess` para que no los redirija a `/`.
- `canRefund` e `isAdmin` permanecen igual → siguen restringidos a ADMIN/FINANZAS.

### 2. `src/components/Layout.tsx`
- Añadir `hasRole("MARKETING")` a las tres condiciones que muestran el link "Equipos" (desktop nav, mobile nav, dropdown de usuario). OPERACIONES ya está.

### 3. Migración SQL — RLS
Actualmente las policies de `equipos` y `participantes` permiten SELECT a ADMIN/JUEZ/FINANZAS/OPERACIONES pero **no a MARKETING**. Sin esto, MARKETING entraría a la página y vería listas vacías.

- `equipos` → reemplazar policy "Team members can view their teams" agregando `MARKETING` al OR de roles.
- `participantes` → reemplazar policy "Participantes visible to team members and staff" agregando `MARKETING`.

(No se tocan las policies de INSERT/UPDATE/DELETE — MARKETING y OPERACIONES seguirán sin poder modificar.)

## Fuera de alcance
- No se cambian permisos de reembolsos, edición de equipos, ni acceso a `inscripciones` (esa policy ya cubre staff vía las pantallas relevantes; si se ve algo faltante al probar, se ajusta después).
