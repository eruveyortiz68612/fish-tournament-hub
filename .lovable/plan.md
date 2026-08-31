# Leaderboard Marlín: mostrar también los equipos en revisión

## Qué está pasando

Revisé los datos del torneo Marlín Azul:

- 12 equipos con pago **confirmado** → son los únicos que hoy aparecen en el leaderboard.
- 8 equipos **en revisión de pago**: Martina, Pepe's Teams, Centurion, CHEPAZ, YELLOW TAIL, Don Balta, VeRoMar, Pikilin.
- 2 equipos **pendientes de pago** y 1 rechazado.

La página de Equipos lista todas las inscripciones sin importar el estado de pago, por eso ahí sí los ves. El leaderboard solo precarga equipos con pago confirmado, y por eso "faltan".

## Solución propuesta

Incluir en el leaderboard del Marlín (y del Sábalo, misma lógica) a los equipos **en revisión de pago**, con una etiqueta que los distinga:

- Aparecen con 0 puntos y 0 capturas hasta que se les publique una captura.
- Llevan una insignia "Pago en revisión" junto al nombre, para que quede claro que aún no está confirmado.
- Los equipos con pago pendiente o rechazado siguen sin aparecer.
- El orden no cambia: puntos, luego hora de la primera captura y, en 0 puntos, por nombre.

## Detalles técnicos

- Nueva función de base de datos `get_torneo_equipos_inscritos_estado(p_torneo_id)` (security definer) que devuelve id, nombre, capitán, logo y `estado_pago`, filtrando por `estado_pago IN ('PAGADO','EN_REVISION')`. Se conserva la función actual para no romper otros usos.
- `src/pages/Leaderboard.tsx` (~línea 271): usar la nueva función en el pre-seed y guardar `estado_pago` en cada fila; renderizar la insignia cuando sea `EN_REVISION`.
- Sin cambios en el cálculo de puntos ni en pollas.
