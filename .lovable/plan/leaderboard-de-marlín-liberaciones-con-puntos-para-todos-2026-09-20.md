# Leaderboard de Marlín: liberaciones con puntos, para todos

Hoy el leaderboard de Marlín solo muestra marlines pesados en báscula (kg) y, como no hay ninguno, la tabla aparece prácticamente vacía. Las liberaciones no se muestran.

## Cómo quedará

Una sola tabla con este orden de premiación:

1. **Primero los marlines pesados en báscula**, cada ejemplar en su propia fila, ordenados por kilos (mayor a menor). Si dos pesan igual, gana el que pesó primero.
2. **Después los equipos por puntos de liberación**, una fila por equipo con la suma de sus puntos, de mayor a menor. Empate: gana el equipo que registró antes su **primera** liberación válida.
3. **Al final, los equipos inscritos sin captura**, en cero.

Puntos de liberación (los mismos de la calculadora del juez): Marlín Azul 300, Pez Vela 100, bono TAG +10.

## Quién entra

Todos los equipos inscritos y pagados que hayan hecho liberaciones publicadas, **hayan comprado o no la polla de Catch & Release**. La polla de C&R conserva su propio ranking, solo con sus inscritos.

## Polla de Catch & Release

Hoy, si dos equipos empatan en puntos dentro de la polla de C&R, quedan en el orden que salgan, sin criterio. Se aplicará el mismo desempate: gana el equipo que registró antes su **primera** liberación válida.

## Detalles visibles

- Cada fila indica si es un pesaje (kilos) o liberación (puntos), para que no se confundan las unidades.
- El podio muestra los tres primeros según ese mismo orden: pesados arriba, luego los de mayor puntaje.
- Mientras no haya ningún marlín pesado, la tabla la encabezan los equipos con más puntos de liberación.

## Alcance técnico

Solo en `src/pages/Leaderboard.tsx`, rama `modalidadTorneo === 'MARLIN'`:

- Mantener el bloque `pesados` tal cual (una fila por captura `PESAJE` de Marlín Azul, por `peso_kg`).
- Agregar un bloque de liberaciones: capturas `tipo === 'LIBERACION'` publicadas, agrupadas por `equipo_id`, sumando `puntos` (fallback a `getMarlinReleasePoints(especie, tag)` si `puntos` viene nulo), con `capturas` = número de liberaciones y `primera_hora` = el mínimo `hora_captura || created_at` del equipo (desempate por la primera liberación, no la última).
- Nuevo campo por fila `tipo_valor: 'kg' | 'pts'`; `puntos` sigue siendo el valor que consume la UI para ordenar y mostrar.
- Orden final: pesados (kg desc, hora asc) → liberaciones (puntos desc, hora asc) → equipos inscritos sin captura (0, alfabético). Un equipo que aparece en pesados también puede aparecer en la fila de liberaciones, ya que son criterios distintos.
- En la tabla y el podio, sustituir el sufijo fijo `kg` de `esMarlinTorneo` por el sufijo de cada fila (`kg` o `pts`).

En `src/pages/Pollas.tsx`, dentro de `buildMarlinLeaderboards`:

- En la rama de puntos (C&R), calcular `primeraHora` como el mínimo `hora_captura || updated_at` de las liberaciones del equipo, en lugar del `null` actual, para que el `sort` ya existente aplique el desempate.

Sin cambios en base de datos ni en las modalidades Junior y Sábalo.
