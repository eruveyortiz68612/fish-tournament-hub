# Falla "Can't find variable: indexedDB" en iPhone

## Qué pasa
Un iPhone (iOS 18.7, Safari) abrió la app en un modo donde el navegador **no ofrece el almacenamiento interno del teléfono** (pasa con el Modo Aislamiento de iOS, algunas ventanas privadas o navegadores dentro de otras apps como WhatsApp/Instagram). La app da por hecho que ese almacenamiento existe siempre; al intentar abrirlo truena 4 veces seguidas en la pantalla de inicio. Para el usuario la app sigue cargando, pero el modo sin señal y la cola de videos quedan rotos sin avisarle.

## Qué voy a cambiar
1. **Revisar antes de usar el almacenamiento**: si el teléfono no lo tiene, la app no truena; funciona en modo solo en línea.
2. **Aviso claro al registrar captura**: si falta el almacenamiento, un aviso "Tu navegador no permite guardar capturas sin señal. Abre la app en Safari normal (no privado) o desactiva el Modo Aislamiento". El registro con señal sigue funcionando; los videos se envían directo.
3. **No reintentar en bucle**: se revisa una sola vez por sesión, así no se generan eventos repetidos.
4. **Registro en el panel**: en lugar de la falla, se guarda un evento informativo "almacenamiento no disponible" para saber cuántos teléfonos están así.
5. Marcar el incidente como resuelto tras publicar y confirmar que no vuelve a aparecer.

No se tocan puntos, pagos, leaderboard ni jueceo.

## Detalles técnicos
- `src/lib/offlineDB.ts`: `isAvailable()` (`typeof indexedDB !== "undefined"` dentro de try); `init()` rechaza con un error tipado `OfflineStorageUnavailable` sin tocar el global; si `open` falla, limpiar `initPromise` para permitir un reintento único.
- `src/hooks/useOffline.ts` y `src/contexts/UploadQueueContext.tsx`: saltar init/sincronización de cola si no está disponible; envolver llamadas a `getDB` para evitar promesas no manejadas.
- `RegistrarCaptura.tsx`: si no hay almacenamiento, enviar sin cola persistente (subida directa) y mostrar el aviso.
- `src/lib/telemetry.ts`: evento `almacenamiento_no_disponible` nivel info, una vez por sesión.
