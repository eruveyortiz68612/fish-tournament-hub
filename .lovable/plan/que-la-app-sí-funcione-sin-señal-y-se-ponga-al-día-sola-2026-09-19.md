# Que la app sí funcione sin señal y se ponga al día sola

## Qué encontré al revisarlo

El modo sin señal existe, pero solo se activa si la app ya sabía que estaba sin internet **en el momento exacto** de tocar "Registrar captura". Todo lo demás se cae:

1. **Si la señal se pierde a media subida, no hay respaldo.** El envío de videos (que se rehizo hace poco para ir en segundo plano) vive solo en la memoria del teléfono. Si se cae la red, queda un botón de "Reintentar"; si el participante cierra la app, apaga la pantalla mucho rato o el teléfono descarga la app de la memoria, ese envío se pierde y la captura nunca llega.
2. **La señal intermitente del mar engaña a la app.** Con una barra de señal el teléfono se reporta "en línea", así que la app intenta el envío normal en vez de guardarlo localmente, y se queda atorada.
3. **Lo guardado sin señal pierde la hora real de la captura.** Al sincronizar se registra con la hora en que llegó al servidor, no la del momento en que se pescó. Para el juez eso es un dato equivocado.
4. **Al recuperar la señal no siempre sincroniza solo.** Solo reacciona al aviso del sistema de "volví a estar en línea", que en datos móviles muchas veces no llega; entonces la captura se queda esperando hasta que el usuario entra a la pantalla y la fuerza.
5. **Lo pendiente se sube sin comprimir y de un solo tirón**, así que un video grande que se guardó sin señal vuelve a fallar al sincronizar.

## Qué voy a cambiar

1. **Una sola cola para todo.** Registrar una captura siempre la guarda primero en el teléfono (datos + archivos) y luego intenta enviarla. Ya no importa si había señal o no al momento de tocar el botón: nada se pierde.
2. **Sobrevive a cerrar la app.** Los envíos pendientes quedan grabados en el teléfono y se retoman solos al volver a abrir la app, desde donde se quedaron.
3. **Se pone al día sola al agarrar señal.** La app revisa la conexión de forma periódica (y al volver a la pantalla, al reabrir la app y cuando el sistema avisa), y en cuanto hay internet real envía lo pendiente en orden, con reintentos y sin duplicar nada.
4. **La hora y fecha reales se conservan.** Se guarda la hora del momento de la captura (del video o del reloj del teléfono) y es la que se registra al sincronizar; el participante sigue sin poder editarla.
5. **Avisos claros.** Un indicador siempre visible: "1 captura guardada, esperando señal", "Enviando 2 de 3 · 40%", "Todo sincronizado". Nada de pantallas congeladas.
6. **Comprimir y subir por partes también en lo pendiente**, igual que en el envío normal, para que un video grande sí termine de subir en señal mala.

No cambia nada del leaderboard, puntos, pollas ni del bloqueo de liberaciones sin polla C&R.

## Nota importante sobre las pruebas

Sin señal la app solo funciona cuando está **instalada desde la app publicada** (agregada a la pantalla de inicio). Dentro de la vista previa del editor el modo sin conexión está desactivado a propósito, así que ahí siempre se verá "sin funcionar". Las pruebas deben hacerse en el teléfono con la app instalada y el modo avión activado.

## Detalles técnicos

- **Unificar `UploadQueueContext` con `offlineDB`**: los jobs dejan de ser solo estado de React y se persisten en un store `upload_jobs` de IndexedDB (payload + blobs + `hora_captura`), con estado (`pendiente`, `subiendo`, `guardando`, `completado`, `error`) y contador de intentos. Al montar el provider se rehidratan y reanudan los jobs no completados.
- **`RegistrarCaptura.tsx`**: elimina la bifurcación `isOnline ? enqueueCaptura : saveOfflineCaptura`; siempre encola. El estado online solo cambia el texto del aviso.
- **`offlineDB.ts`**: sube a `DB_VERSION = 4`, agrega `hora_captura` a `OfflineCaptura` y el store `upload_jobs`; migración no destructiva de la cola v3 existente.
- **`useOffline.ts`**: `syncCaptura` pasa a usar `uploadResumable` de `src/lib/uploadCaptura.ts` y `compressVideo`; inserta `hora_captura` en `capturas`; se mantiene la idempotencia por UUID estable + ventana de 60 s.
- **Disparadores de sincronización**: además de `online`, añadir `visibilitychange`, `focus` y un `setInterval` de 60 s que llama a `checkRealConnectivity()` cuando hay pendientes, tanto en línea como fuera; el lock de `localStorage` ya evita corridas dobles.
- **Indicador**: `OfflineIndicator.tsx` y `UploadProgressBar.tsx` leen la misma cola persistida para no mostrar dos estados distintos.
- Sin cambios en tablas, RLS, edge functions ni en la lógica de rankings.
