# Indicador "Liberaciones que subió el juez" sobre todas las liberaciones con video

## Qué pide el cambio

Hoy el indicador "Liberaciones que subió el juez" usa como base solo las liberaciones **autorizadas** (validadas o publicadas): 49. Eso deja fuera las rechazadas, y muchas de esas también tuvieron video que el juez terminó subiendo a mano.

Lo que se quiere medir es **cuántas veces el juez tuvo que hacer manualmente algo que el equipo debió hacer desde su teléfono**, por cualquier circunstancia de la app. Por eso la base correcta es **todas las liberaciones que sí tienen video**, hayan sido aprobadas o rechazadas.

Con los datos actuales del torneo: de 72 liberaciones, 60 tienen video (12 quedaron sin video), y de esas 60, el video de 15 lo subió el juez. El indicador pasaría a mostrar **15 de 60 (25%)** en lugar de 15 de 49.

## Qué se cambia

1. La base del indicador pasa a ser: liberaciones del torneo activo **que tienen al menos un archivo** (video o foto), sin importar su estado (válidas, publicadas o rechazadas).
2. El contador del juez sigue siendo cuántas de esas fueron subidas por él.
3. La ficha explicativa de la tarjeta se actualiza para decirlo en palabras: "sobre todas las liberaciones con video, cuántas las tuvo que subir el juez manualmente, porque el equipo no logró hacerlo desde su teléfono".

No cambia ningún otro indicador ni la forma de contar el video subido por el juez.

## Detalle técnico

- Migración sobre `get_app_kpis(_desde, _torneo_id)`:
  - `capturas_juez_base`: pasa de liberaciones en estado `VALIDADO`/`PUBLICADO` a liberaciones del torneo con al menos un archivo (fila en `captura_media` o `media_url` no nulo), sin filtrar por `estado`.
  - `capturas_juez`: sin cambio de criterio (subida hecha por el juez, detectada por el primer segmento de `captura_media.media_url`/`capturas.media_url` igual a `capturas.juez_id`), pero calculado sobre esa nueva base.
- `AppMonitorPanel.tsx`: solo se actualiza el texto de la ficha `explica` de la tarjeta "Liberaciones que subió el juez" para reflejar la nueva base. El resto del panel queda igual.
- Verificación: llamada autenticada a `rpc/get_app_kpis` comprobando `capturas_juez_base = 60` y `capturas_juez = 15`.
