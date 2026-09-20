# Subir el límite de video a 500 MB

## Qué pasó con Dinamita

Hoy no llegó ningún intento de Dinamita al servidor: el aviso lo dio la propia app en el teléfono, antes de enviar nada. El video pasaba del tope actual de 300 MB, así que ni siquiera empezó la transferencia. Su video del 18 de septiembre pesó 286 MB, justo al filo del límite, así que un video un poco más largo lo rebasa fácil.

No hay problema de permisos, ni de conexión, ni de la versión de la app: es solo el tope.

## Qué se va a cambiar

1. **El tope por archivo sube de 300 MB a 500 MB**, tanto en el aviso que ve el participante como en el servidor que recibe el archivo.
2. **Los textos de la app se actualizan** a "Máx. 500 MB cada uno", en el registro de captura y al agregar material extra a una captura ya hecha.
3. **Aviso honesto para videos muy pesados**: si el archivo pasa de 250 MB, antes de enviarlo se avisa que puede tardar varios minutos y que conviene mantener la app abierta.
4. **Si aun así el video pasa de 500 MB**, el mensaje explica qué hacer: recortar el video en el teléfono o grabar el siguiente en menor calidad, en vez del aviso seco de "archivo muy grande".

## Verificación

- Confirmar que el servidor acepta un archivo de más de 300 MB.
- Confirmar que en el teléfono ya aparece "Máx. 500 MB".
- Avisar a Dinamita para que reintente su video una vez publicado el cambio.

## Detalles técnicos

- `src/components/captura/MultiMediaUploader.tsx`: `MAX_FILE_SIZE` a `500 * 1024 * 1024`; texto del pie a "Máx. 500 MB cada uno"; mensaje de rechazo con sugerencia de recorte; aviso para archivos > 250 MB.
- `src/components/captura/CapturaMediaGallery.tsx`: reusa `MAX_FILE_SIZE`; actualizar los textos fijos de "300 MB".
- Bucket `capturas`: `file_size_limit` de 300 MB a 500 MB con `storage_update_bucket` (el límite global del proyecto ya lo permite).
- Sin cambios en RLS, tablas, edge functions, puntuación ni leaderboard.
