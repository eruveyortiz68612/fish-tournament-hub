# Que un video lento no bloquee el registro de la captura

## Qué pasó con Norteños

Su liberación sí quedó registrada y publicada (Marlín Azul, 5:16 pm), pero la subió el juez a mano desde su equipo, con los dos videos que el equipo le pasó por WhatsApp (39 MB y 6.7 MB). Desde el celular del equipo el envío se quedó cargando y nunca terminó.

El equipo no tenía ningún bloqueo: su inscripción está pagada y sí compró la polla C&R, así que la liberación estaba permitida. El problema fue el envío del video, no los permisos.

Hoy la app hace todo en un solo paso: primero sube los videos completos y solo al final crea la captura. Con señal de muelle o mar, un video de 40 MB puede tardar mucho; mientras tanto no existe nada en el sistema, el juez no ve ningún reporte y el pescador solo ve una barra que no avanza.

## Qué propongo cambiar

1. **Registrar primero, subir después.** Al tocar "Registrar captura" se crea de inmediato el reporte (equipo, pescador, especie, tipo y hora real). Eso tarda un segundo. Los videos se suben en segundo plano y se van adjuntando a esa captura conforme terminan.
2. **El juez ve el reporte al instante**, marcado como "video en camino", y ya puede ir preparando la revisión sin esperar a que suba el archivo ni pedirlo por WhatsApp.
3. **Aviso claro para el pescador**: "Captura registrada. Tu video se sigue enviando (2 de 3, 45%)", y si tarda mucho, cuánto falta en MB. Nada de pantalla congelada.
4. **La pantalla no se apaga mientras sube** (en los teléfonos que lo permiten), porque al bloquearse el celular la subida se frena.
5. **Sesión siempre fresca antes de cada intento**, para que una subida larga no falle al vencerse la sesión a media carga.
6. **Botón "avisar al juez"** en la propia captura si el video lleva mucho sin terminar, para dejar registro en vez de recurrir a WhatsApp.

Se conserva todo lo que ya funciona: la cola guardada en el teléfono, el reintento automático al recuperar señal, la hora real de la captura y el bloqueo de liberaciones sin polla C&R.

## Importante

La versión con la cola offline aún debe estar publicada e instalada en los teléfonos para que estos arreglos lleguen a los participantes. Al terminar conviene publicar y pedirles que abran la app publicada (no la vista previa) para que se actualice.

## Detalles técnicos

- `UploadQueueContext.tsx`: invertir el orden del job. Nueva fase `registrando` que inserta en `capturas` (estado `REPORTADO`, `media_url` null, `hora_captura` del payload) antes de tocar los archivos; el `captura_id` resultante se guarda en `PersistedUploadJob` para que un reinicio de la app no cree una captura duplicada. Cada archivo subido inserta su fila en `captura_media` inmediatamente (el trigger `sync_captura_media_url` ya rellena `media_url`). El job se borra de IndexedDB solo cuando todos los archivos están adjuntos.
- Reintento de inserción: si la creación de la captura falla por red, el job queda en `esperando` y se reintenta con el mismo UUID generado en cliente para evitar duplicados.
- `uploadCaptura.ts`: obtener el token con `supabase.auth.getSession()` en cada intento (ya lo hace) y además refrescarlo con `refreshSession()` si falta menos de 5 min para vencer; exponer bytes enviados/total en `onProgress` para mostrar MB restantes.
- Wake Lock: `navigator.wakeLock.request("screen")` mientras haya un job activo, liberado al terminar; fallback silencioso donde no exista.
- `UploadProgressBar.tsx`: nuevo estado `registrando`, y en `subiendo` mostrar "Captura ya registrada · enviando video X de Y · Z%" con MB restantes.
- Jueceo (`CapturaReview.tsx` / `Jueceo.tsx`): mostrar la etiqueta "video en camino" cuando la captura no tenga filas en `captura_media`, y refrescar al llegar el archivo.
- Sin cambios en tablas, RLS, edge functions, leaderboard ni pollas.
