# Estadísticas del torneo por especie

Agregar al panel de estadísticas el desglose de capturas por especie: marlines liberados, marlines pesados en báscula, dorados, atunes, wahoos y pez vela.

## Datos actuales (torneo activo, capturas publicadas)

- Marlín Azul liberado: 34 · Pez Vela liberada: 15
- Dorado: 9 · Atún Aleta Amarilla: 2 · Wahoo: (en pesajes) — todo tipo PESAJE excepto liberaciones

## Cambios

1. **Función `get_torneo_stats` (base de datos)**: agregar columnas al resultado:
   - `marlins_liberados` — Marlín Azul, tipo LIBERACION
   - `marlins_bascula` — Marlín Azul, tipo PESAJE
   - `pez_vela_liberados` — Pez Vela, tipo LIBERACION
   - `dorados` — Dorado
   - `atunes` — Atún Aleta Amarilla
   - `wahoos` — Wahoo
   - Todos cuentan capturas con estado distinto de RECHAZADO (igual criterio que "Capturas Totales"). Se normaliza la especie igual que en la app (sin acentos, mayúsculas) para no perder variantes de escritura.
   - Incluye `GRANT EXECUTE` a anon/authenticated/service_role (la función ya existe, se reemplaza con la misma firma ampliada).

2. **`DashboardStats.tsx`**: debajo de las 4 tarjetas actuales, una nueva sección "Capturas por especie" con tarjetas o una fila de contadores:
   - Marlines liberados (con conteo y total de puntos no, solo conteo)
   - Marlines en báscula
   - Pez Vela liberados
   - Dorados, Atunes, Wahoos
   - Se actualizan solas con el canal en tiempo real que ya existe.
   - Si el torneo es JUNIOR o SABALO, la sección se oculta (esas modalidades no manejan estas especies).

3. Sin cambios en reglamento, leaderboard ni pollas. Solo lectura de datos existentes.

## Detalles técnicos

- Migración SQL: `CREATE OR REPLACE FUNCTION get_torneo_stats(uuid)` devolviendo las columnas nuevas junto con las actuales; los conteos por especie usan `COUNT(*) FILTER (WHERE ...)`.
- Componente: mismo patrón de tarjetas actuales (iconos Fish/Trophy de lucide), valores "—" sin conexión.
- Verificación: comparar contra los conteos reales de la base (34 marlines liberados, 15 pez vela, 9 dorados, 2 atunes publicados; los totales sin filtro de estado serán iguales o mayores por capturas pendientes).
