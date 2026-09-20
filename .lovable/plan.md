# El video de Cachorro no llegó: rescatarlo y que no vuelva a pasar

## Qué encontré (con datos)

- La captura de **CACHORRO TEAM** sí quedó registrada: liberación de Pez Vela, hora 14:49, estado "Reportado" (creada 14:56:59). El juez ya la ve.
- Esa captura **no tiene ningún archivo**: no hay ni una fila de video asociada.
- En el almacenamiento **no existe ningún archivo subido por esa cuenta** (fra@intra.mx), ni hoy ni antes. O sea, el video nunca empezó a llegar al servidor; no es que se haya cortado a la mitad.
- Como contraste, a la misma hora Watcha sí logró subir dos videos de ~11 MB sin problema, así que el servidor y los permisos están bien.

Conclusión: el envío del video se quedó del lado del teléfono. El reintento automático solo corre mientras la app está abierta, y hoy el equipo no tiene ninguna forma de "volver a mandar el video" desde su propia captura: solo el juez puede agregar archivos.

## Qué haría

**1. Rescatar esta captura ahora (sin tocar código)**
   - Pedir a Cachorro que abra la app con buena señal y la deje abierta un minuto: si el envío quedó guardado en el teléfono, se reanuda solo.
   - Si no sale solo, que manden el video por WhatsApp y el juez lo agrega desde la revisión de esa captura con "Agregar fotos o videos". La captura y su hora real se conservan.

**2. Que el equipo pueda reenviar su propio video**
   - En "Mi equipo", cada captura del equipo muestra su estado y, si no tiene video, un botón **"Enviar video"** para elegir el archivo y adjuntarlo a esa misma captura (sin crear una captura nueva ni cambiar la hora).
   - Sirve tanto si el envío falló como si el video lo grabó otra persona del equipo.

**3. Avisar claro cuando el video no salió**
   - Hoy, si los 3 intentos fallan, la app lo deja en silencio como "se seguirá intentando". Se cambia por un aviso visible y persistente: "El video no se ha enviado — toca para reintentar", con el nombre del archivo.
   - Si el archivo pasa del límite (300 MB) o el teléfono no puede leerlo, se dice exactamente eso al momento de elegirlo, en vez de fallar después.

**4. Que el juez distinga los casos**
   - En la revisión, una captura sin archivo pasa de "Video en camino" a "Video no recibido" cuando ya pasaron más de 10 minutos desde que se registró, para que el juez sepa cuándo pedirlo por otro medio.

No cambia nada de puntos, leaderboard, pollas ni validación.

## Detalles técnicos

- Nuevo componente `MisCapturasPendientes` en `src/pages/MiEquipo.tsx`: lista capturas del equipo del torneo activo con conteo de `captura_media`; reutiliza `CapturaMediaGallery` con `allowUpload` para los integrantes del propio equipo (la política de inserción en `captura_media` ya permite a cualquier usuario autenticado adjuntar en torneos abiertos; lectura ya cubierta por `Team members can view their own captura_media`).
- `src/contexts/UploadQueueContext.tsx`: tras agotar los 3 intentos, el job queda en `error` (no `esperando`) con mensaje accionable y botón de reintento manual; se mantiene el reintento automático por señal, pero el estado visible ya no dice que todo va bien.
- `src/components/captura/MultiMediaUploader.tsx`: validar que el archivo sea legible (`file.slice(0,1).arrayBuffer()`) al seleccionarlo y avisar si falla.
- `src/components/captura/CapturaMediaGallery.tsx`: usar `created_at` de la captura para alternar el texto "Video en camino" / "Video no recibido" pasados 10 min.
- Sin cambios en base de datos, RLS ni edge functions.
