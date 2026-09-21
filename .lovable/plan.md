# Plan: conteo de ejemplares con TAG en las tarjetas de especies

## Objetivo
En las tarjetas de marlines y pez vela de "Capturas por especie", mostrar cuántos fueron tagueados (campo `tag = true` en `capturas`).

## Cambios
1. **Migración (nueva)**: `CREATE OR REPLACE` de `get_torneo_stats` agregando 3 columnas:
   - `marlins_liberados_tag` — liberaciones de marlín con TAG
   - `marlins_bascula_tag` — marlines en báscula con TAG
   - `pez_vela_liberados_tag` — pez vela liberados con TAG
   Mismo criterio actual (no rechazadas, especie normalizada sin acentos). `GRANT EXECUTE` a anon, authenticated, service_role.
2. **`src/components/DashboardStats.tsx`**:
   - Interfaz `Stats` y estado inicial con los 3 campos nuevos; asignación desde la fila de la RPC.
   - En las tarjetas de Marlines liberados, Marlines en báscula y Pez Vela liberados, una línea pequeña bajo el número: "X con TAG" (se muestra aunque sea 0). Las demás especies no cambian.

## Verificación
- Consulta directa a la base comparando los conteos TAG vs. un conteo manual por `tag = true`.
- Captura en preview a 390 px confirmando que las tarjetas siguen legibles con la línea extra.
