# Forzar que todos los teléfonos usen la versión más nueva

## Qué está pasando

Hoy la app sí revisa si hay versión nueva, pero con tres huecos que explican por qué
algunos teléfonos siguen viendo resultados distintos en la clasificación:

- La revisión contra el servidor se hace al abrir la app y luego cada 5 minutos,
  pero se salta por completo en pantallas "delicadas" (registrar captura, mi equipo,
  inscripción, jueceo). Un teléfono que abre directo ahí nunca se actualiza.
- Cuando el teléfono no está en una pantalla delicada, la actualización espera a que
  el usuario esté inactivo 30 segundos o cambie de app. Si está usando la app todo el
  tiempo, nunca se recarga.
- El aviso "Nueva versión disponible" se puede cerrar y no vuelve hasta 5 minutos
  después, así que se puede ignorar indefinidamente.
- El bloqueo por versión vieja solo existe en "Registrar captura". La clasificación
  no lo tiene, por eso ahí se ven datos viejos sin ningún aviso.

## Qué voy a cambiar

1. **Revisión de versión en toda la app, no solo en una pantalla**
   - Al abrir la app, al volver a ella (cambiar de pestaña o de app) y cada 2 minutos,
     se compara la versión del teléfono con la publicada.
   - La revisión ya no se salta en ninguna pantalla; lo que cambia es qué se hace
     cuando hay diferencia.

2. **Actualización obligatoria cuando hay versión nueva**
   - En pantallas normales (clasificación, inicio, pollas, premios, etc.): la app se
     actualiza sola de inmediato, sin esperar inactividad.
   - En pantallas donde el usuario puede estar llenando algo (registrar captura,
     inscripción, mi equipo, jueceo): aparece un aviso fijo arriba, que **ya no se
     puede cerrar**, con el botón "Actualizar ahora". Al salir de esa pantalla, la
     actualización se aplica sola.

3. **La clasificación nunca muestra datos de una versión vieja**
   - Si la clasificación detecta que el teléfono trae versión vieja, muestra una
     tarjeta "Tienes una versión antigua" con "Actualizar ahora" en lugar de la tabla,
     igual que ya hace "Registrar captura".

4. **Botón y liga de emergencia**
   - Se mantiene "Actualizar app" en el menú.
   - Para casos rebeldes, se le puede pasar a cualquier equipo la liga
     `...lovable.app/?resetApp=1`, que borra todo lo guardado en el teléfono y
     descarga la versión nueva. Esto ya existe y seguirá funcionando.

5. **Verificación**
   - Entrar con una cuenta de equipo desde el navegador y comprobar que la
     clasificación muestre a todos los equipos con sus puntos reales.
   - Simular un teléfono con versión vieja y confirmar que se actualiza solo en la
     clasificación y que en "Registrar captura" sale el aviso que no se puede cerrar.

No se toca la base de datos, ni los puntos, ni los criterios de desempate.

## Detalles técnicos

- `src/main.tsx`: extraer `detectServerVersionMismatch` a un módulo reutilizable;
  bajar el intervalo a 2 min, quitar el `return` por `isOnCriticalRoute()` dentro del
  intervalo y disparar también en `visibilitychange` → visible y en `focus`.
- Nuevo `src/lib/versionGate.ts`: estado compartido (`staleBuild: boolean`) con
  suscripción, hook `useStaleBuild()` y `applyUpdate()` que llama
  `fullAppReset({ preserveAuth: true })` + `location.reload()`.
- Al detectar mismatch: si `!isOnCriticalRoute()` → `applyUpdate()` inmediato; si es
  ruta crítica → marcar `staleBuild` y emitir `pwa-update-available`.
- `src/components/UpdateAvailableBanner.tsx`: quitar el botón X / `dismissed` cuando
  el aviso viene de mismatch de build; mantener visible hasta actualizar; al cambiar
  a ruta no crítica, llamar `applyUpdate()`.
- `src/pages/Leaderboard.tsx`: usar `useStaleBuild()` y renderizar la misma tarjeta
  bloqueante que ya existe en `RegistrarCaptura.tsx` (extraerla a
  `src/components/StaleBuildCard.tsx` y reusarla en ambos).
- `src/lib/safeAutoUpdate.ts`: `shouldAutoReload()` deja de exigir inactividad para
  rutas no críticas (sigue bloqueando rutas críticas).
- Sin migraciones, sin cambios en edge functions ni en RLS.
