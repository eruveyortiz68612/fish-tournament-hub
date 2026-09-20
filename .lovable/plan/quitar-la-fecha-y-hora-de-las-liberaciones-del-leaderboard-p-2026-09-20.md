# Quitar la fecha y hora de las liberaciones del leaderboard público

## Qué se va a hacer

La fecha y hora de cada liberación dejará de verse en el leaderboard que consultan los equipos y el público en general. Esa información seguirá siendo visible solo para el juez y el staff, tanto en su control de capturas como en la vista previa del leaderboard dentro del módulo de jueceo. El orden de la tabla no cambia: el desempate sigue usando internamente la hora de la primera liberación, simplemente deja de mostrarse.

1. **Tarjetas del leaderboard (`src/pages/Leaderboard.tsx`)**: quitar el distintivo que dice "Primera liberación 20/09 10:43" (o "Pesado …") de cada tarjeta de equipo. El resto de la tarjeta queda igual: posición, nombre, capitán, número de liberaciones y puntos.
2. **Detalle de capturas de un equipo (`src/components/leaderboard/EquipoCapturasDialog.tsx`)**: la columna "Hora" de la tabla de capturas pasará a ser visible únicamente para juez y staff, igual que hoy lo es la columna de video. Los equipos ya no verán la hora de cada captura, solo especie, tipo, peso, medidas, TAG, estado y puntos.

Sin cambios en la base de datos, en permisos ni en criterios de puntuación o desempate. Las vistas del juez (`MarlinLeaderboardPreview`, `LeaderboardPreview`) conservan la hora tal como están.

## Detalles técnicos

- `src/pages/Leaderboard.tsx` línea ~823: eliminar el bloque `{esMarlinTorneo && !sinPuntos && equipo.primera_hora && (<Badge …>Primera liberación/Pesado + toLocaleString…</Badge>)}`. El cálculo interno de `primera_hora` (usado para ordenar) se conserva intacto.
- `src/components/leaderboard/EquipoCapturasDialog.tsx`: la columna "Hora" (línea ~175) y su celda (línea ~253) se envuelven con la misma condición `isStaff` que ya usa la columna "Media" (líneas 170/195). `horaStr` solo se calcula si es staff.
- Verificación: revisar la pantalla de Clasificación en vista de escritorio y móvil para confirmar que ya no aparece ninguna fecha, y que el orden de la tabla se mantiene.
