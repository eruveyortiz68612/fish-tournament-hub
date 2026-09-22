# Indicador "Liberaciones que subió el juez": base = liberaciones con video, conteo = solo las hechas 100% por el juez

## Qué cambia y por qué

Hoy el indicador "Liberaciones que subió el juez" usa como base solo las liberaciones autorizadas (49). Eso no mide lo que interesa: cuántas veces el juez tuvo que hacer manualmente, desde su módulo de captura, lo que el equipo debió subir desde su teléfono.

Dos correcciones:

1. **La base**: todas las liberaciones del torneo que sí tienen video (aprobadas o rechazadas). Hoy son 60 de 72.
2. **El conteo**: solo cuentan las liberaciones cuyos archivos fueron subidos **en su totalidad por el juez**. Si el equipo subió su video y el juez solo agregó uno complementario, **no cuenta**: ahí la app funcionó bien.

Con los datos actuales del torneo (ya verificado en la base): de 60 liberaciones con video, **16 fueron subidas por completo por el juez** (27%) y en ninguna hay mezcla de archivos del equipo y del juez; las 44 restantes las subió solo el equipo.

## Cómo se distingue cada caso

Cada archivo guarda en su ruta quién lo subió. Una liberación cuenta como "manual del juez" cuando **todos** sus archivos los subió el juez; cuenta como "del equipo" cuando al menos un archivo lo subió el equipo.

Además, el módulo de captura manual del juez ya intenta dejar una anotación en la bitácora (`CAPTURA_MANUAL_JUEZ`), pero hoy esa anotación falla en silencio porque la bitácora no permite escrituras desde la app. Se corrige ese permiso para que de aquí en adelante quede el registro explícito y el indicador sea aún más preciso a futuro.

## Qué se verá

La tarjeta pasa a mostrar **16 de 60 (27%)**, y su ficha explica: "sobre todas las liberaciones con video, en cuántas el juez tuvo que crear y subir todo manualmente porque el equipo no logró hacerlo desde su teléfono; no cuentan los videos complementarios que el juez agregó a capturas que el equipo sí subió".

## Detalle técnico

- Migración sobre `get_app_kpis(_desde, _torneo_id)`:
  - `capturas_juez_base`: liberaciones del torneo con al menos un archivo (`captura_media` o `media_url`), sin filtrar por `estado`.
  - `capturas_juez`: de esas, las que **todos** sus archivos (rutas de `captura_media.media_url` más `capturas.media_url`) tienen como primer segmento al `juez_id` de la captura.
- Migración adicional: política en `audit_log` que permita al personal (juez incluido) insertar anotaciones; se mantiene prohibido borrar o modificar. Esto reactiva el registro `CAPTURA_MANUAL_JUEZ` que ya existe en el código.
- `AppMonitorPanel.tsx`: solo se actualiza el texto de la ficha `explica` de la tarjeta. El resto del panel queda igual.
- Verificación: llamada autenticada a `rpc/get_app_kpis` esperando `capturas_juez_base = 60` y `capturas_juez = 16`.
