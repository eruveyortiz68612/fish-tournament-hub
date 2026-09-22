# Arreglar los indicadores de capturas del panel

## Lo que encontré

- **Rechazadas duplicado**: la tarjeta "Capturas rechazadas" aparece dos veces en el panel (en el bloque de jueceo y otra vez en Inscripciones y capturas), con el mismo cálculo.
- **Rechazos mezclados**: de los 31 rechazos del torneo, unos 13 son por aviso repetido, video ya validado o porque la app no dejó subir el video; el resto son por no cumplir el protocolo (no se presentó a báscula, sin objeto del día, especie no visible, talla menor). Hoy todos cuentan igual.
- **"Fallas al registrar captura" en cero**: el registro de captura y el envío de video **no reportan nada** cuando fallan. El contador lee errores marcados como del área "capturas" y ninguna parte de la app los marca así; además la medición se instaló después del torneo, así que las fallas que tú viviste con el usuario de Cachorro no quedaron guardadas en ningún lado. Por eso sale 0: no es que no hubiera fallas, es que nadie las anotó.
- **Capturas del juez**: 34 de los archivos del torneo fueron subidos por el juez, dato que hoy no se muestra.

## Qué se cambia

### 1. Quitar el duplicado
Queda una sola tarjeta de rechazos, en el bloque de Inscripciones y capturas.

### 2. Rechazos separados en dos
- **Rechazos por falla o duplicado** (el que importa): avisos repetidos, video ya validado, video que no se pudo subir. Con meta y semáforo.
- **Rechazos por reglamento**: informativo, sin semáforo, porque no es una falla de la app.
La ficha de cada tarjeta lista los motivos incluidos.

### 3. Nuevo indicador: capturas que tuvo que subir el juez
Porcentaje de liberaciones autorizadas cuyo video lo subió el juez en lugar del equipo, con el número exacto (por ejemplo 34 de 49). Mientras más alto, más equipos no lograron subir desde su teléfono.

### 4. Usuarios con versión vieja, con nombre y contacto
La sección de versiones deja de ser sólo un conteo: se puede abrir y ver **quién** trae versión vieja (nombre, correo, teléfono, equipo y última vez que usó la app), con botón para copiar la lista y así avisarles uno por uno.

### 5. Que las fallas de captura sí se registren
Se empieza a anotar cada falla al registrar una captura o subir su video: qué falló, en qué paso, el tamaño del video, la conexión, el equipo y el usuario. A partir de ahí el indicador deja de salir en cero y cada falla aparece en la lista de incidentes con su detalle técnico para revisarla.

### 6. Semáforo de tres colores
Hoy cada indicador sólo dice "cumple" o "no cumple". Pasa a tener tres estados: **verde** cuando cumple la meta, **amarillo** cuando está cerca (hasta un 20% por debajo de la meta, o el doble del límite en los indicadores donde menos es mejor) y **rojo** cuando está claramente fuera. El color se ve en el número, el borde de la tarjeta y la etiqueta, y la ficha de cada indicador explica en qué rango cae y dónde empieza cada color.



## Detalle técnico

- `get_app_kpis`: se agregan `capturas_rechazadas_app` y `capturas_rechazadas_reglamento` (clasificación por patrón sobre `motivo_rechazo`: `duplicad|repetid|ya (fué|fue) validad|ya validado|no permite subir|no subi(ó|eron) video` → app/duplicado; el resto reglamento), `capturas_juez` y `capturas_juez_base` (liberaciones en `VALIDADO`/`PUBLICADO` del torneo, comparando el primer segmento de `captura_media.media_url`/`capturas.media_url` contra `capturas.juez_id`), y `usuarios_desactualizados` (lista de `user_id`, versión, último uso y datos de `profiles`/`equipos`, tomando como versión vigente la más reciente vista en `app_eventos`).
- `AppMonitorPanel.tsx`: se elimina la tarjeta duplicada de la sección de jueceo; se añaden las tarjetas de rechazos separados y de capturas del juez, cada una con su ficha `explica`; la sección "Versiones activas" gana un `Dialog` con la tabla de usuarios desactualizados y botón de copiar.
- Telemetría de capturas, sin tocar la lógica de negocio: en `RegistrarCaptura.tsx` los `catch` existentes llaman `trackError(..., area: "captura")` con paso, tamaño, equipo y torneo; en `UploadQueueContext.tsx` los eventos `upload_inicio`/`upload_estancado`/`upload_exito`/error pasan `area: "captura"`; en `uploadCaptura.ts` se reportan `UploadNotStartedError` y `UploadStalledError`. El manejo de error que ve el usuario no cambia.
- `MetaCard`: el booleano de cumplimiento se sustituye por `estado: "ok" | "alerta" | "falla"` calculado desde `meta`, `mayorEsMejor` y un umbral intermedio opcional (`metaAlerta`, por defecto meta × 0.8 cuando mayor es mejor y meta × 2 cuando menor es mejor). Colores por token semántico (`success`, `warning`, `destructive`); la ficha muestra los tres rangos.

## Alcance

Sólo lectura, medición y presentación. No se toca jueceo, registro de capturas, clasificación ni finanzas: si la medición falla, la app sigue igual.
