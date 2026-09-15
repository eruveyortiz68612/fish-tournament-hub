# Marlín 2026: separar el leaderboard por kilos de los puntos de catch & release

Hoy el leaderboard de Marlín suma puntos de todas las capturas (pesadas y liberadas) en una sola tabla. Así lo entendí de tu mecánica:

- El leaderboard principal es **solo de marlines pesados en báscula** y se ordena por **kilos**, no por puntos.
- Cada **marlín pesado** es un renglón del leaderboard: un equipo puede presentar varios y ocupar, por ejemplo, 1º y 2º lugar.
- El peso lo captura el **juez manualmente** en báscula, junto con largo y ancho.
- **Especies varias** también es por mayor peso en kg, capturado por el juez en báscula.
- Los **puntos son solo de catch & release** y no se suman en el leaderboard: se usan únicamente dentro de la sección de pollas de C&R, con su propio ranking por polla.
- Las pollas **Mini, Media, Master y Mamastrosa** se adjudican solo con marlín pesado en báscula; son premios alternos al leaderboard.

## Cambios

### 1. Leaderboard de Marlín (por kilos, un renglón por ejemplar)
- Solo cuentan capturas de pesaje en báscula, de Marlín Azul, publicadas.
- Cada marlín pesado ocupa su propio lugar, ordenado por **kg** (con decimal). Un mismo equipo puede aparecer varias veces y llevarse más de un lugar.
- Cada renglón muestra equipo, peso en kg y hora de pesaje; la columna deja de decir "puntos".
- Los equipos inscritos que aún no pesan aparecen al final con 0 kg, una sola vez.
- Empate en kg: gana el que pesó primero.
- El podio muestra los tres ejemplares más pesados, con kilos en lugar de puntos.

### 2. Catch & release fuera del leaderboard

- Las capturas liberadas dejan de aparecer y de sumar en el leaderboard principal.
- Su ranking por puntos se mantiene únicamente dentro de la polla de catch & release, como ya está diseñada.

### 3. Pollas por peso
- Mini, Media, Master, Mamastrosa y Especies Varias siguen adjudicándose por mayor peso en báscula (ya funciona así); se verifica que ignoren por completo las liberaciones.

### 4. Captura del juez
- En el registro manual de pesaje de Marlín el juez ingresa: peso en kg, largo y ancho; en pesaje **no se calculan ni se piden puntos**.
- En catch & release se conservan los puntos actuales (Marlín Azul 300, Pez Vela 100, bono TAG +10).

### 5. Datos ya registrados
- Las capturas de pesaje existentes conservan su peso; sus puntos dejan de usarse para el leaderboard, así que no se altera ningún dato histórico.

## Alcance técnico

- `src/pages/Leaderboard.tsx`: para modalidad MARLIN, filtrar `tipo = 'PESAJE'` y especie Marlín Azul, construir la lista con **un renglón por captura** (no agrupada por equipo), ordenar por `peso_kg` desc y hora asc, y renderizar kg en podio y tabla. Los equipos inscritos sin pesaje se agregan una sola vez al final con 0 kg.

- `src/components/jueceo/CapturaManualDialog.tsx` y la revisión en `src/pages/Jueceo.tsx`: en pesaje Marlín ocultar el campo de puntos (guardar 0) y mostrar peso/largo/ancho.
- `src/pages/Pollas.tsx`: confirmar que las pollas por peso excluyen capturas liberadas y que la de C&R sigue por puntos.
- Sin cambios en la base de datos ni en Sábalo/Junior.
