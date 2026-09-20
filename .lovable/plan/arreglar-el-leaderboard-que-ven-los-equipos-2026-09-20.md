# Arreglar el leaderboard que ven los equipos

## Qué está pasando

Entrando con la cuenta de Cachorro, la tabla lo pone en 1º con 110 puntos y a todos los demás en 0. Los datos en el sistema están bien: Moro, Norteños, Born2Run, Don Balta y otros tienen 620 puntos con sus liberaciones ya publicadas.

El problema es de permisos de lectura: la pantalla trae las capturas publicadas junto con el nombre y capitán del equipo, y un usuario normal solo tiene permiso de ver la ficha de **su propio** equipo. Cuando el nombre del equipo no se puede leer, la captura se descarta de la tabla. Por eso Cachorro solo se ve a sí mismo y el resto aparece con 0.

Los jueces y el staff sí ven la tabla completa, porque ellos sí pueden leer todos los equipos. Es decir: la tabla del juez está bien y la que ven los participantes está incompleta.

## Qué se va a hacer

1. Crear una consulta pública y segura que devuelva únicamente lo que la tabla necesita mostrar de cada equipo: nombre, capitán y logo. Nada de teléfono, correo ni datos de contacto.
2. Hacer que la pantalla de Clasificación use esa consulta en lugar de leer la ficha completa del equipo, para que cualquier participante vea a todos los equipos con sus puntos reales.
3. Ajustar el acomodo de las tarjetas en celular: en la pantalla de Cachorro el nombre, la hora de la primera liberación y los puntos se encimaban. El nombre del equipo tendrá más espacio y la hora pasará debajo, sin encimarse.
4. Comprobar entrando con la cuenta de Cachorro que la tabla muestre el orden correcto (620 puntos arriba, Cachorro con sus 110).

No cambia ningún criterio de puntuación ni de desempate: solo se corrige lo que cada usuario alcanza a ver.

## Detalles técnicos

- Nueva función `get_leaderboard_equipos(p_torneo_id uuid)` en modo `security definer`, que regresa `id, nombre, capitan, logo_url` de los equipos con inscripción en el torneo. La vista existente `equipos_leaderboard` no sirve aquí: es `security_invoker`, no tiene `logo_url` y no tiene grants para `anon`/`authenticated`.
- `src/pages/Leaderboard.tsx`: quitar el embed `equipo:equipos!equipo_id(...)` de la consulta a `capturas` y resolver los datos del equipo desde el resultado de la nueva función (un solo fetch, mapa por `equipo_id`). El filtro `c.equipo && ...` deja de descartar filas.
- Ajuste de layout en las tarjetas de la lista (bloque ~línea 780-840): columnas con `min-w-0`, badges en `flex-wrap` y la hora en su propio renglón en pantallas chicas.
- Sin cambios en `marlinRanking.ts`, en pollas ni en el control del juez.
