## Objetivo
Hacer que el botón **“Actualizar ahora”** realmente active la nueva versión y fuerce una recarga limpia en navegador, sin romper el modo offline/PWA.

## Plan
1. **Corregir la activación del service worker**
   - Ajustar la configuración PWA para que el service worker generado sí escuche el mensaje `SKIP_WAITING` que ya manda el banner.
   - Mantener el flujo con confirmación del usuario: no actualizar automáticamente mientras está usando la app.

2. **Hacer el click más robusto**
   - En el banner, cuando el usuario dé click, marcar estado de “actualizando” para evitar dobles clicks.
   - Si el nuevo worker no toma control rápido, usar un fallback seguro: llamar `registration.update()` y recargar después de un breve margen.

3. **Mantener HTML fresco en web**
   - Conservar `NetworkFirst` para navegaciones y `cleanupOutdatedCaches` para limpiar caches viejos.
   - No tocar datos dinámicos ni consultas del leaderboard.

## Resultado esperado
Al aparecer **“Nueva versión disponible”**, dar click en **“Actualizar ahora”** debe recargar la página y mostrar la versión nueva tanto en computadora como en celular.