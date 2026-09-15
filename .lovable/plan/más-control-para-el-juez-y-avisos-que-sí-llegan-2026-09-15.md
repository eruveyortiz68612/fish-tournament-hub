# Más control para el juez y avisos que sí llegan

## 1. El juez puede corregir capturas ya publicadas

- En el módulo de jueceo, cada captura publicada tendrá un botón "Editar".
- Se puede corregir peso, largo, ancho, longitud y la hora de captura en los pesajes, y los puntos en catch & release.
- El cambio se refleja al instante en el leaderboard y en las pollas; no hay que volver a autorizar.
- Es obligatorio escribir el motivo del ajuste; queda guardado en la bitácora con el nombre del juez.
- Solo mientras el torneo no esté finalizado.

## 2. Volver a poner "Despublicar"

- Se agrega otra vez el botón "Despublicar" en la vista del juez del torneo de Marlín (hoy solo existe en la vista del resto de modalidades).
- Pide un motivo, saca la captura del leaderboard y de las pollas, y la regresa a la cola de pendientes para revisarla de nuevo.

## 3. Más videos para sustentar una captura

- En la ficha de la captura, el equipo podrá agregar fotos o videos adicionales después de haberla enviado, mientras el torneo siga abierto.
- El juez ve todos los archivos en orden, con la fecha de cada uno, y puede pedir material adicional al rechazar o al dejar un comentario.
- El juez también puede agregar archivos él mismo (por ejemplo, el video de la báscula).
- Se mantienen los límites de tamaño y formatos ya existentes.

## 4. Hora y fecha de captura manual

- Hoy la app no guarda la hora de captura cuando el equipo registra desde el celular; solo se toma de los datos del archivo cuando existen.
- Nuevo comportamiento: la app toma la hora del video o la foto; si no la encuentra, usa automáticamente la hora del reloj del teléfono al momento de registrar. El equipo nunca puede escribir ni cambiar esa hora; solo la ve.
- Únicamente el juez puede corregir la hora al validar (importante porque los empates se deciden por hora), dejando motivo en la bitácora.

## 5. Que sí lleguen los avisos del juez

- Al autorizar una captura en el torneo de Marlín hoy no se genera ningún aviso (solo se generaba en las otras modalidades), y los rechazos se guardan sin verificar si fallaron.
- Se generará un aviso en la campanita de la app para todos los integrantes del equipo cuando el juez: aprueba y manda a autorización, autoriza y publica, rechaza, despublica o ajusta una captura publicada.
- Además se enviará la notificación al celular (push) a los integrantes que ya tengan las notificaciones activadas, con el mismo texto.
- Si el aviso no se puede guardar, el juez verá el error en pantalla en vez de que pase desapercibido.

## Detalles técnicos

- `MarlinLeaderboardPreview.tsx`: agregar diálogo de despublicar (mismo patrón que `LeaderboardPreview.tsx`), edición en línea de capturas publicadas y registro en `audit_log`.
- `CapturaReview.tsx`: modo edición para capturas en estado `PUBLICADO`; campo de `hora_captura`; motivo obligatorio guardado en `comentario_juez` + `audit_log`.
- `RegistrarCaptura.tsx`: setear `hora_captura` automáticamente (EXIF del primer archivo o el reloj del dispositivo al enviar), mostrado solo como texto, sin campo editable.
- Nueva utilidad compartida `src/lib/notificarEquipo.ts`: inserta en `notificaciones` para el equipo y llama a la función `enviar-aviso-push` para los `push_subscriptions` de los integrantes; se usa en aprobación, autorización, rechazo, despublicación y ajuste.
- `enviar-aviso-push`: aceptar envío dirigido a un equipo (lista de `user_id`) además del flujo actual de avisos.
- Subida posterior de archivos: reutilizar `MultiMediaUploader` dentro de `CapturaMediaGallery`, insertando en `captura_media` (ya permite varios archivos por captura).
- Sin cambios de esquema salvo, si hiciera falta, políticas de `captura_media` para permitir inserciones posteriores del equipo y del juez.
