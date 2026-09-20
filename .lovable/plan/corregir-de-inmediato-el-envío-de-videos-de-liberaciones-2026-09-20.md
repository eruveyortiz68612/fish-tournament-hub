# Corregir de inmediato el envío de videos de liberaciones

## Diagnóstico confirmado

- La nueva liberación de **CACHORRO TEAM** sí llegó al juez: Pez Vela, reportada a las 08:56 hora local.
- Llegó sin video y no existe ningún archivo de Cachorro en el almacenamiento. El teléfono no alcanzó siquiera a iniciar la transferencia.
- A la misma hora otros equipos sí subieron videos, por lo que el almacenamiento y los permisos generales están funcionando.
- El flujo actual registra primero la liberación y después puede intentar optimizar el video en el teléfono. Ese paso ocurre antes de enviar el primer bloque y puede detenerse en ciertos teléfonos; por eso el juez recibe la liberación pero no llega ningún archivo.

## Corrección urgente

1. **Enviar primero, sin optimización previa**
   - Quitar la regrabación/compresión del camino de las liberaciones.
   - El video original empieza a subir por partes inmediatamente después de registrar la captura.
   - Se conserva la reanudación automática si la señal se corta.

2. **No esperar a guardar todo el video en el teléfono**
   - Iniciar el envío y el respaldo local en paralelo, en vez de esperar a que el archivo completo termine de copiarse al almacenamiento interno del navegador.
   - Si el teléfono no permite guardar un video grande localmente, la subida continúa de todos modos y se muestra un aviso claro.

3. **Falla visible y recuperable**
   - Si no se envió ni el primer bloque en 20 segundos, mostrar: **“El video todavía no se está enviando”** con botones **Reintentar** y **Elegir video otra vez**.
   - No decir “se enviará solo” cuando en realidad nunca comenzó.

4. **Reenviar sin duplicar la liberación**
   - En la captura ya registrada del equipo, permitir adjuntar nuevamente el video a esa misma liberación.
   - El juez también conserva la opción actual de agregar el video recibido por otro medio.

5. **Estado correcto para el juez**
   - Mostrar “Video en camino” solo mientras existe un envío activo.
   - Si después de 10 minutos no llegó ningún archivo, mostrar “Video no recibido”.

## Recuperación de Cachorro

La liberación existente no se borra ni se vuelve a crear. Después del cambio, Cachorro podrá abrir esa captura y elegir otra vez el video original; quedará asociado a la hora ya registrada.

## Detalles técnicos

- `src/contexts/UploadQueueContext.tsx`: eliminar `compressVideo/shouldCompress` de este flujo; iniciar `runJob` sin bloquearlo detrás de `offlineDB.saveUploadJob`; conservar el respaldo local en paralelo; distinguir `subiendo` sin primer progreso de `esperando` por falta real de red.
- `src/lib/uploadCaptura.ts`: exponer el inicio efectivo de la transferencia y aplicar vigilancia de 20 segundos hasta el primer `onProgress`; mantener 45 segundos para atasco posterior y reanudación TUS.
- `src/pages/MiEquipo.tsx`: listar capturas recientes del equipo sin medios y ofrecer “Enviar video” reutilizando la subida reanudable; nunca insertar otra captura.
- `src/components/captura/UploadProgressBar.tsx`: acciones “Reintentar” y “Elegir video otra vez” cuando el archivo no inició.
- `src/components/captura/CapturaMediaGallery.tsx`: estado “Video no recibido” después de 10 minutos sin medios.
- Sin cambios en puntos, leaderboard, pollas ni validación.
