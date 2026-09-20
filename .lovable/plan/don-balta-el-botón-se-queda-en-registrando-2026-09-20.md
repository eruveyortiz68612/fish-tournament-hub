# Don Balta: el botón se queda en "Registrando..."

## Qué encontré

La pantalla de la foto **no corresponde a la versión actual de la app**. Dice "Máx. 1GB cada uno"; la versión vigente dice "Máx. 300 MB". El teléfono de Don Balta está usando una copia vieja guardada en el celular, de cuando el video se enviaba completo *antes* de guardar la captura: por eso el botón se queda en "Registrando..." indefinidamente con un video grande.

Datos que lo confirman:

- Hoy no llegó ninguna captura ni archivo de Don Balta; su última subida propia fue el 18 de septiembre (dos videos de ~205 MB, que sí entraron).
- En la liberación del 19 de septiembre el video terminó subiéndolo el juez.
- Otros equipos subieron videos grandes hoy mismo sin problema (uno de 236 MB a las 11:47).

Y hay una razón por la que su teléfono no se actualiza solo: la app evita recargarse automáticamente en pantallas delicadas, y "Registrar captura" y "Mi Equipo" son justamente dos de ellas. Si el equipo entra directo a registrar, nunca toma la versión nueva.

## Qué voy a cambiar

1. **Aviso de actualización obligatorio antes de registrar**
   - Al abrir "Registrar captura", la app revisa si el teléfono trae una versión vieja.
   - Si es así, muestra un aviso claro: "Tienes una versión antigua de la app" con un botón **Actualizar ahora** que limpia lo guardado y recarga.
   - El formulario queda deshabilitado hasta actualizar, para no perder tiempo en un envío que va a fallar.

2. **Que "Registrando..." nunca se quede colgado**
   - Si el guardado de la captura tarda más de 15 segundos, se corta y aparece un mensaje con **Reintentar** y **Actualizar app**, en vez de un botón girando para siempre.
   - La consulta que evita liberaciones duplicadas también recibe ese límite de tiempo: hoy, con señal mala, puede quedarse esperando sin respuesta.

3. **Botón permanente "Actualizar app"**
   - En el menú, una opción para forzar la actualización cuando alguien reporte algo raro, sin depender de que el teléfono lo decida.

4. **Verificación con Don Balta**
   - Después de publicar: que abra la app, toque Actualizar y confirme que el aviso de tamaño diga 300 MB.
   - Registrar la liberación: la captura debe guardarse de inmediato y el video seguir enviándose en segundo plano con su barra de avance.
   - Si su captura de hoy ya se perdió, se registra de nuevo y el video se reenvía desde "Mi Equipo" sin duplicar.

No se tocan puntos, leaderboard, pollas ni la validación del juez.

## Detalles técnicos

- `src/lib/appVersion.ts`: exponer un chequeo de versión (fetch con `cache: "no-store"` al manifiesto/`index.html` del build y comparación contra la versión compilada) reutilizable desde componentes.
- `src/pages/RegistrarCaptura.tsx`: ejecutar ese chequeo al montar; si hay desfase, renderizar tarjeta bloqueante con `forceReloadAndClearCaches()`. Envolver la consulta de duplicados y el `enqueueCaptura` con `Promise.race` y timeout de 15 s; en timeout, liberar `loading` y mostrar toast con acciones Reintentar / Actualizar.
- `src/components/Layout.tsx`: entrada de menú "Actualizar app" que llama `forceReloadAndClearCaches()`.
- `src/lib/safeAutoUpdate.ts`: sin cambios en las rutas críticas; la actualización en esas pantallas pasa a ser explícita por el usuario.
- Sin cambios en base de datos, RLS, edge functions ni en el bucket `capturas`.
