## Problema

- En la **PWA instalada** (celular) la actualización funciona al 100%.
- En **Chrome/Edge web** la página se queda con una versión vieja: a veces ni aparece el banner "Nueva versión disponible", y cuando aparece y se da click, no cambia nada.

## Causa

El service worker actual usa `registerType: "prompt"` con un banner manual. En navegadores web pasa esto:

1. El navegador guarda en su **caché HTTP propia** el `index.html` y el `sw.js` (independiente del service worker). Cuando reabres la pestaña, sirve copias viejas antes de que el SW alcance a chequear si hay versión nueva.
2. El service worker viejo además cachea HTML con `NetworkFirst`, pero ese HTML viejo puede apuntar a archivos JS con hash que ya no existen, dejándote en una versión congelada.
3. El banner depende de que `reg.update()` detecte un SW nuevo *después* del `load`. Si el navegador sirvió todo desde caché, ni siquiera llega a ese punto.
4. Edge es más agresivo con su caché que Chrome, por eso ahí ni aparece el botón.

La PWA instalada no sufre esto porque iOS/Android no tienen esa capa de caché HTTP del navegador encima.

## Plan

1. **Cambiar a auto-actualización del service worker**
   - Pasar de `registerType: "prompt"` a `registerType: "autoUpdate"`.
   - Activar `skipWaiting: true` y `clientsClaim: true` para que el SW nuevo tome control sin pedir permiso.
   - Quitar la lógica del banner manual y la espera de click — ya no es necesaria y es lo que está fallando.

2. **Asegurar que el HTML siempre se revalide**
   - Mantener `NetworkFirst` para navegaciones con `networkTimeoutSeconds: 3`.
   - Bajar el `maxAgeSeconds` del cache `html-navigations` a algo muy corto (5 minutos) para que ni siquiera el SW guarde HTML viejo mucho tiempo.
   - Mantener `cleanupOutdatedCaches: true`.

3. **Forzar chequeo de versión más temprano**
   - En `main.tsx`, llamar a `reg.update()` inmediatamente al registrar el SW (no esperar al primer intervalo de 60s).
   - Bajar el poll de updates de 60s a 30s.
   - Cuando llegue un SW nuevo, recargar automáticamente la pestaña (silencioso si está oculta o inactiva, igual que hoy con `safeAutoUpdate`).

4. **Banner queda como respaldo informativo**
   - Mantener el banner solo para el caso raro en que el usuario esté en una ruta crítica (inscripción, jueceo, captura) y no se pueda recargar solo. En ese caso sí pide click.
   - Si el usuario da click, recarga directo sin depender de mensajes `SKIP_WAITING`.

5. **Comportamiento por navegador**
   - No hace falta código distinto por navegador. La misma estrategia (`autoUpdate` + `NetworkFirst` corto + `update()` temprano) funciona igual en Chrome y Edge. La diferencia que viste fue por timing de caché HTTP, no por API distinta.

## Resultado esperado

- Al abrir `torneosmastersdelgolfo.lovable.app` en Chrome o Edge, en menos de unos segundos el SW detecta la versión nueva y la página se recarga sola con el contenido actualizado.
- Solo si estás en medio de un flujo crítico (inscripción, registrar captura, jueceo) verás el banner pidiendo click manual, para no perder lo que estás llenando.
- La PWA instalada en celular sigue funcionando igual de bien que ahora.

## Detalle técnico (referencia)

Archivos a tocar:
- `vite.config.ts` → `registerType`, `skipWaiting`, `clientsClaim`, `maxAgeSeconds` del cache `html-navigations`.
- `src/main.tsx` → `reg.update()` inmediato, poll a 30s, recarga automática en `controllerchange` (ya existe, validar).
- `src/components/UpdateAvailableBanner.tsx` → simplificar: solo mostrarse en rutas críticas, click = `window.location.reload()` directo + limpieza de caches como fallback.
- `src/lib/safeAutoUpdate.ts` → sin cambios.
