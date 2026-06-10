## Objetivo (solo torneo SABALO)

1. Mostrar **todos los equipos inscritos** en el leaderboard (los que no tienen puntos aparecen al final).
2. Mostrar el **podio** desde que exista al menos 1 equipo con puntos > 0 (1, 2 o 3 lugares según haya).
3. Agregar módulo **"Ganadores Primer Sábalo"** con los ganadores del **Día 1 y Día 2 simultáneamente**:
   - Día 1: se "congela" una vez terminado el día (ya no cambia aunque entren capturas nuevas con fecha posterior — lo cual de todos modos no aplica).
   - Día 2: se muestra el ganador en cuanto haya primera captura ese día.
   - Reglamento aplicado: **primera captura del día, sin importar el tipo** (LIBERACION o PESAJE).

## Cambios en `src/pages/Leaderboard.tsx`

### A) Listado completo de equipos (solo SABALO)

En el branch MARLIN/SABALO de `fetchLeaderboard`, cuando `currentTorneoObj?.modalidad === 'SABALO'`:

1. Traer `inscripciones` del torneo con `estado_pago = 'PAGADO'` join `equipos(id, nombre, capitan, logo_url)`.
2. Inicializar `equiposMap` con todos esos equipos (0 puntos, 0 capturas, `primera_hora=null`).
3. Sumar puntos y capturas de las `capturas` con `estado='PUBLICADO'` (igual que hoy).
4. Orden: `puntos desc → primera_hora asc → nombre asc`.

MARLIN y JUNIOR conservan exactamente el comportamiento actual.

### B) Podio

Mostrar el podio cuando exista **al menos 1 equipo con puntos > 0**. Renderizar dinámicamente 1, 2 o 3 huecos según haya. Los equipos con 0 puntos nunca aparecen en el podio, solo en la tabla.

### C) UI del listado

Equipos con 0 puntos: fila en `text-muted-foreground`, sin medalla, con badge sutil `Sin capturas aún`. Numeración `#` correlativa 1..N.

### D) Nuevo componente `src/components/leaderboard/PrimerSabaloPanel.tsx`

- Props: `torneoId`, `fechaInicio`, `fechaFin` (del torneo SABALO).
- Calcula los días del torneo iterando entre `fecha_inicio` y `fecha_fin` (típicamente 2 días).
- Para cada día consulta `capturas` con `torneo_id = ?`, `estado = 'PUBLICADO'`, **sin filtro de tipo**, ordenadas por `hora_captura asc NULLS LAST, created_at asc`, join a `equipos(nombre, logo_url)` y filtra al cliente las que caen en ese día (zona horaria America/Mexico_City).
- Toma la **primera** captura de cada día como ganador "Primer Sábalo".
- Render: tarjeta con N sub-tarjetas (Día 1, Día 2, …), cada una mostrando logo + nombre del equipo, hora de captura, badge `Tipo: LIBERACION/PESAJE` y badge `🏆 Primer Sábalo del Día`. Si todavía no hay captura para un día futuro o en curso, muestra estado vacío `Aún sin primer sábalo`.
- Se suscribe a cambios en realtime de `capturas` para refrescar.
- **Congelado natural**: como se toma la primera del día por timestamp, una vez terminado el día el ganador del Día 1 ya no cambia (no llegarán capturas con `hora_captura` anterior). Si un juez despublica esa captura, el siguiente "primer del día" automáticamente toma su lugar — comportamiento correcto según reglamento.

Se monta en `Leaderboard.tsx` solo cuando `currentTorneoObj?.modalidad === 'SABALO'`, debajo del `CierreBasculaCountdown` y arriba del podio.

## Caché offline

`cacheLeaderboardData` recibe la lista completa (incluye 0 puntos), por lo que offline también se ve. El `PrimerSabaloPanel` muestra estado vacío si no hay datos cacheados.

## Fuera de alcance

- No se tocan JUNIOR ni MARLIN.
- No se modifica jueceo ni báscula.
- No se persiste el ganador en BD: se deriva de capturas publicadas (fuente única de verdad).
- No se modifican RLS.
