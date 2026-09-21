# Plan: conteo de ejemplares con TAG en liberaciones

## Objetivo
En las tarjetas de marlines liberados y pez vela liberados de "Capturas por especie", mostrar cuántos fueron tagueados (campo `tag = true` en `capturas`). Los marlines pesados en báscula no llevan TAG: su tarjeta queda sin esa línea.

## Cambios
1. **Migración (nueva)**: `CREATE OR REPLACE` de `get_torneo_stats` agregando 2 columnas:
   - `marlins_liberados_tag` — liberaciones de marlín con TAG
   - `pez_vela_liberados_tag` — pez vela liberados con TAG
   Mismo criterio actual (no rechazadas, especie normalizada sin acentos). `GRANT EXECUTE` a anon, authenticated, service_role.
2. **`src/components/DashboardStats.tsx`**:
   - Interfaz `Stats` y estado inicial con los 2 campos nuevos; asignación desde la fila de la RPC.
   - En las tarjetas de Marlines liberados y Pez Vela liberados, una línea pequeña bajo el número: "X con TAG" (se muestra aunque sea 0). Las demás especies no cambian.

## Verificación
- Consulta directa a la base comparando los conteos TAG vs. un conteo manual por `tag = true`.
- Captura en preview a 390 px confirmando que las tarjetas siguen legibles con la línea extra.
