# Subida de videos más rápida y sin bloqueos

## Qué pasa hoy

Al registrar una captura, la app envía cada archivo completo de una sola vez, uno tras otro, sin mostrar avance. Con videos de teléfono (que pueden pesar cientos de MB) en señal de muelle o datos móviles esto tarda muchos minutos: el botón solo dice "Subiendo archivos...", la pantalla parece congelada y si la señal se corta, el envío empieza otra vez desde cero. Además el participante no puede hacer nada más mientras tanto.

## Qué va a cambiar

1. **Compresión automática de videos pesados**
   Antes de enviarlo, la app reduce el video en el mismo teléfono cuando pasa de ~40 MB: lo baja a 720p con calidad suficiente para validar la captura. Un video de 300 MB suele quedar en 20–40 MB, o sea hasta 10 veces más rápido de subir. Se ve un aviso "Optimizando video..." con porcentaje. Si el teléfono no puede comprimir, se envía el original sin bloquear nada.

2. **Barra de avance real y envío reanudable**
   Cada archivo muestra su porcentaje y el total ("2 de 3 · 64%"). El envío se hace por partes, así que si se cae la señal se reanuda desde donde iba en lugar de reiniciar. Se mantienen los reintentos automáticos actuales.

3. **Subida en segundo plano**
   Al confirmar la captura, la app avisa "Tu captura se está enviando" y el participante puede seguir navegando. Una barra fija abajo muestra el avance, con opción de cancelar, y al terminar aparece la confirmación. Si algo falla, queda un botón de "Reintentar" con los archivos ya seleccionados.

4. **Límites y avisos claros**
   El máximo por archivo baja de 1 GB a 300 MB (arriba de eso se pide recortar el video), y se avisa si el archivo es muy pesado y se está usando red móvil.

Lo mismo aplica al subir videos extra desde el detalle de una captura (el juez pidiendo más material) y no cambia nada de la lógica de puntos, validación ni leaderboard.

## Detalles técnicos

- **Compresión**: `MultiMediaUploader.tsx` gana un paso de transcodificación con `MediaRecorder` + `<video>` + `canvas` (sin dependencias nativas), con umbral configurable (40 MB), salida 1280x720 a ~2.5 Mbps; fallback silencioso al archivo original si el navegador no soporta el codec. Se conserva `originalDate`/`hora_captura` del archivo original.
- **Reanudable con progreso**: nuevo `src/lib/uploadCaptura.ts` que usa `tus-js-client` contra el endpoint resumable de Storage (`/storage/v1/upload/resumable`, chunk 6 MB) con el token de sesión; expone `onProgress` por archivo. Se reemplaza `supabase.storage.upload` en `RegistrarCaptura.tsx` y `CapturaMediaGallery.tsx`, manteniendo la secuencia actual: subir archivos → insertar `capturas` → insertar `captura_media`, con el mismo rollback si falla el insert.
- **Segundo plano**: nuevo contexto `src/contexts/UploadQueueContext.tsx` (provider en `App.tsx`) con la cola de subidas y estado por archivo; componente `UploadProgressBar.tsx` fijo abajo. `RegistrarCaptura.tsx` encola y navega, en vez de esperar el `await`.
- **Límites**: `MAX_FILE_SIZE` a 300 MB en `MultiMediaUploader.tsx` y `CapturaMediaGallery.tsx`; se actualiza el `file_size_limit` del bucket `capturas` por migración para que coincida.
- Sin cambios en RLS, tablas de capturas, notificaciones ni cálculo de rankings.
