## Problema

La captura se publicó directo al leaderboard sin autorización porque `CapturaManualDialog.tsx` (el formulario "Captura manual" del juez) todavía:
1. Inserta la captura con `estado: 'PUBLICADO'` (línea 291)
2. Inserta inmediatamente en `leaderboard_publicado` (línea 342)

Esto bypassa el gate de `PENDIENTE_PUBLICACION` que ya implementamos en `CapturaReview.tsx`.

## Cambios

### `src/components/jueceo/CapturaManualDialog.tsx`
- Cambiar `estado: "PUBLICADO"` → `estado: "PENDIENTE_PUBLICACION"`.
- Eliminar el `INSERT INTO leaderboard_publicado` (líneas ~342). Ahora solo entra a la cola.
- Actualizar el toast de éxito: "Captura enviada a cola de publicación. Autorízala desde 'Vista previa Leaderboard'."

## Resultado esperado

Todo flujo de creación de capturas (reporte de equipo + revisión, o captura manual del juez) termina en `PENDIENTE_PUBLICACION`. La única forma de pasar a `PUBLICADO` es desde la pestaña "Vista previa Leaderboard" con el botón de autorización.

## Archivos a tocar
- `src/components/jueceo/CapturaManualDialog.tsx` (solo el handler de submit y el mensaje de éxito).

Sin cambios de DB ni de otros componentes.