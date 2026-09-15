# Pollas por peso: una fila por ejemplar, igual que el leaderboard

## Qué pasa hoy

En las pollas que se deciden por peso (Mini, Media, Master, Mamastrosa, Especies Varias) la tabla muestra **una sola fila por equipo**, con su ejemplar más pesado. Por eso Los Marlins, que tienen 3 marlines pesados, aparecen una sola vez, mientras que el leaderboard general sí muestra cada ejemplar por separado.

## Qué se va a cambiar

- En las pollas por peso, cada ejemplar pesado en báscula será **su propia fila**, ordenado de mayor a menor kilos, con desempate por hora de presentación. Un mismo equipo puede ocupar varios lugares (1°, 2°, 3°), igual que en el leaderboard general.
- Cada fila mostrará el equipo, el capitán y el peso con un decimal.
- Los equipos inscritos sin ejemplar pesado siguen apareciendo al final en 0 kg, y el conteo de "equipos inscritos" se mantiene contando equipos únicos (no ejemplares).
- Las pollas de Catch & Release no cambian: siguen sumando puntos por equipo, una fila por equipo.

## Detalle técnico

En `src/pages/Pollas.tsx`, dentro de `buildMarlinLeaderboards`:

- Cuando `isPesoPolla(polla.nombre)` es verdadero, generar el ranking recorriendo las capturas `PUBLICADO` de tipo `PESAJE` que pasen el filtro de especie y pertenezcan a equipos inscritos en esa polla, creando un elemento por captura (kg desde `peso_kg`, fallback `peso_lb / 2.20462`, truncado a un decimal) en lugar de reducir a un máximo por equipo.
- Añadir `capturaId` (y hora de captura) al tipo `TeamRanking` para que las filas tengan clave única; `equipoId` se repite entre filas.
- Ordenar por kg descendente y luego por `hora_captura`/`updated_at` ascendente.
- Agregar al final los equipos inscritos sin pesaje con 0 kg.
- Mantener el conteo de equipos con `Set` sobre `inscritos`, no sobre `rankings`.
- La rama de puntos (C&R) queda intacta.
