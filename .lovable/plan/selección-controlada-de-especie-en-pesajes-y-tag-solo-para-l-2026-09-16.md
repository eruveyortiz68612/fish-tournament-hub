# Selección controlada de especie en pesajes y TAG solo para liberación

## Problema

En "Registrar Captura" (torneo Marlín), al escoger **Pesaje** la especie se escribe a mano en un campo de texto libre, lo que permite nombres que la app no cataloga bien (como pasó con `marlin` en vez de `Marlín Azul`). Además la casilla de **TAG** sigue activa en pesajes, aunque el TAG solo aplica a liberaciones (C&R).

## Cambios

En `src/pages/RegistrarCaptura.tsx`, solo la pantalla de captura del equipo en torneo Marlín:

### 1. Especie con lista desplegable también en pesaje

- Reemplazar el campo de texto libre por una lista desplegable con las especies oficiales:
  - **Marlín Azul** — etiquetada como concurso principal (báscula, talla mínima 99").
  - **Atún Aleta Amarilla**, **Dorado**, **Wahoo** — etiquetadas como "Especies varias".
- Con esto toda captura de pesaje queda guardada con el nombre exacto que reconocen el leaderboard y las pollas, sin errores de escritura.
- La liberación conserva su lista actual (Marlín Azul 300 pts, Pez Vela 100 pts).
- Al cambiar entre Pesaje y Liberación se limpia la especie elegida, para que no quede una especie de la otra lista.

### 2. TAG deshabilitado en pesaje

- Al escoger **Pesaje**, la casilla "¿Tiene TAG?" se desactiva y se desmarca automáticamente (`tag = false`), con una nota breve: "El TAG solo aplica a liberaciones (C&R)".
- Al volver a **Liberación** la casilla se habilita de nuevo.
- El guardado y el modo offline ya respetan el valor `false`, sin más cambios.

### 3. Sin cambios en lo demás

- No se toca Junior ni Sábalo, ni la captura manual del juez (ya usa lista controlada), ni validaciones, ni la base de datos.

## Detalles técnicos

- Archivo: `src/pages/RegistrarCaptura.tsx` (rama Marlín del formulario, líneas ~597-665).
- El desplegable usa los mismos nombres que `normalizeMarlinSpecies` reconoce como oficiales, así el leaderboard general y las pollas clasifican sin normalización adicional.
- Verificación: typecheck y revisión visual del formulario en los tres estados (pesaje, liberación, cambio entre ambos).
