# Arreglar los problemas al subir videos

## Qué está pasando

Al revisar el flujo actual de envío encontré tres causas que explican lo que reportan los participantes ("tarda mucho", "se congela", "no pasa nada"):

1. **La "optimización" del video corre en tiempo real.** Para reducir el video, la app lo reproduce completo en segundo plano y lo vuelve a grabar. Un video de 4 minutos tarda 4 minutos solo en optimizarse, antes de empezar a subir. Y si el participante bloquea la pantalla o cambia de app, el teléfono pausa esa reproducción: la barra se queda clavada en el mismo porcentaje y nunca termina.
2. **No hay detección de atasco.** Si la señal se cae a medias, el envío puede quedarse quieto indefinidamente sin error y sin avance: parece congelado para siempre.
3. **Si el participante cierra la app, el envío se pierde** sin aviso, porque la subida vive solo mientras la pantalla está abierta.

## Qué voy a cambiar

1. **Optimización mucho más rápida y con salida garantizada**
   - Se acelera la regrabación (se procesa el video a velocidad rápida en vez de tiempo real), así un video de varios minutos se optimiza en una fracción del tiempo.
   - Si la optimización no avanza durante 15 segundos (pantalla bloqueada, teléfono limitado), se cancela sola y se envía el video original: nunca más se queda clavada.
   - Se sube el umbral: solo se optimizan videos de más de 80 MB. Los medianos se envían directo, que ya es más rápido que regrabarlos.
   - Aviso honesto en pantalla: "Optimizando video… mantén la app abierta".

2. **Detección de atasco al enviar**
   - Si no hay avance durante 45 segundos, la app reinicia el envío desde el último bloque confirmado en lugar de quedarse esperando.
   - Después de varios intentos fallidos, se muestra un mensaje claro ("Se perdió la conexión, toca Reintentar") en vez de una barra que no se mueve.

3. **Aviso al salir de la app**
   - Mientras haya un envío en curso, el teléfono advierte antes de cerrar o recargar la página.
   - La barra de envío muestra el nombre del archivo y su tamaño para que se entienda por qué tarda.

4. **Ayuda para archivos muy grandes**
   - Si el video pasa de 150 MB se sugiere, antes de enviarlo, recortarlo o grabar el siguiente en menor calidad, con una estimación de tiempo según la conexión detectada.

No cambia nada de la validación del juez, el cálculo de puntos, el leaderboard ni las pollas.

## Detalles técnicos

- `src/lib/videoCompress.ts`: subir `COMPRESS_THRESHOLD_BYTES` a 80 MB; reproducir con `video.playbackRate` alto (4x, con fallback a 2x si el navegador lo ignora) y usar `requestVideoFrameCallback` cuando exista; watchdog de 15 s sobre `video.currentTime` que aborta el `MediaRecorder` y devuelve el archivo original; reemplazar el `setTimeout` de 10 min por la salida del watchdog; silenciar la pista de audio del elemento para que la aceleración no bloquee la reproducción.
- `src/lib/uploadCaptura.ts`: envolver `tus.Upload` con un temporizador de inactividad (45 s sin `onProgress` → `upload.abort(false)` y reintento desde el último offset); exponer `onStalled`; subir `maxAttempts` de `uploadWithRetry` a 3 con backoff.
- `src/contexts/UploadQueueContext.tsx`: nuevo estado `stalled` en el job, mensajes de error diferenciados (sin conexión vs. error del servidor) y registro de `fileName`/`fileSize` por archivo para mostrarlos.
- `src/components/captura/UploadProgressBar.tsx`: mostrar nombre y tamaño del archivo en curso, etiqueta de reconexión cuando el job está atascado.
- `src/components/captura/MultiMediaUploader.tsx`: aviso para archivos > 150 MB usando `navigator.connection.effectiveType` cuando esté disponible; ajustar el texto del umbral de optimización.
- `src/App.tsx` (o el provider): `beforeunload` activo mientras existan jobs en curso.
- Sin cambios en base de datos, RLS, edge functions ni en el bucket.
