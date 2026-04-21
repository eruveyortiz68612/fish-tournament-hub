

# Aviso de versión desactualizada para usuarios con app cacheada

## Problema

Usuarios con la PWA/app vieja instalada siguen ejecutando código antiguo (logic vieja de inscripción, schema desactualizado). Cuando algo falla, ven un error genérico ("violates RLS policy") sin entender que la causa es su versión obsoleta. Necesitamos:

1. Detectar automáticamente cuando hay versión nueva disponible y avisar.
2. Cuando ocurra un error técnico (ej. RLS, schema mismatch), mostrar un aviso claro pidiendo actualizar.

## Estado actual

- `vite.config.ts` ya tiene `registerType: "autoUpdate"` en VitePWA → genera `/sw.js` con auto-update.
- `src/main.tsx` registra el SW manualmente, hace `reg.update()` cada 60s, y recarga al cambiar `controllerchange`.
- **Problema con el flujo actual**: `controllerchange` recarga inmediatamente sin avisar al usuario (puede perder datos del formulario que está llenando), y si el SW está "waiting" el usuario nunca lo activa hasta cerrar pestañas.

## Solución (3 piezas)

### Pieza 1 — Banner "Nueva versión disponible" (proactivo)

Nuevo componente `src/components/UpdateAvailableBanner.tsx` que:
- Se monta una sola vez (en `App.tsx`, dentro del `BrowserRouter`).
- Escucha eventos del registration del SW: cuando detecta un SW en estado `installed` con `navigator.serviceWorker.controller` presente → hay versión nueva esperando.
- Muestra banner fijo arriba con: "🔄 Nueva versión disponible. Toca aquí para actualizar." + botón "Actualizar ahora".
- Al tocar: envía `postMessage({type: 'SKIP_WAITING'})` al SW waiting → el `controllerchange` ya existente recarga la página.
- Diseño: sticky top, color `bg-primary`, pequeño y no intrusivo, se puede cerrar con X (pero reaparece a los 5 min).

Cambios en `src/main.tsx`:
- Quitar el `controllerchange` que recarga inmediato (ya no queremos auto-reload silencioso). Mantener solo recarga después de `SKIP_WAITING` enviado por el banner.
- Exponer la `ServiceWorkerRegistration` vía un evento custom `pwa-update-available` que el banner escuchará.
- Al detectar `reg.waiting` o `reg.installing` que pase a `installed` con controller existente → emitir el evento.

### Pieza 2 — Versionado del bundle + helper de detección de error de versión

Agregar al build una constante `APP_VERSION` (timestamp del build) inyectada por Vite vía `define`:
```text
vite.config.ts → define: { __APP_VERSION__: JSON.stringify(new Date().toISOString()) }
```

Crear `src/lib/appVersion.ts`:
- Exporta `APP_VERSION`.
- Exporta `isStaleVersionError(error)`: heurística que detecta errores típicos de versión vieja:
  - Mensaje contiene "violates row-level security" + endpoint inscripciones/participantes.
  - `error.code === 'PGRST204'` (columna no existe en cache).
  - `error.message` con "column ... does not exist".

### Pieza 3 — Toast con CTA de actualización en errores

En `src/pages/Inscripcion.tsx` (donde más reportes hay), envolver el `catch` del `handleSubmit` con detección:
- Si `isStaleVersionError(error)` → en vez del toast genérico, mostrar toast `error` con descripción: "Parece que estás usando una versión antigua de la app. Cierra y vuelve a abrirla, o toca aquí para recargar." + botón "Recargar ahora" que hace `window.location.reload(true)` y limpia caches:
  ```text
  caches.keys().then(ks => ks.forEach(k => caches.delete(k)))
  → navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.update()))
  → window.location.reload()
  ```
- Si no es stale → comportamiento actual.

Aplicar también al `catch` de `MiEquipo.tsx` (registro de capturas) y `RegistrarCaptura.tsx` por ser los flujos críticos.

## Sobre usuarios con la app NATIVA Capacitor instalada

La app Capacitor empaqueta el bundle web; si está cacheado en el WebView local, el SW no se actualiza igual. El banner cubre el 90% de casos PWA web. Para Capacitor, el toast de error con instrucción "cierra y vuelve a abrir" + (en el futuro) re-publicar el APK es la salida. No agregamos lógica nativa por ahora.

## Lo que NO se toca

- Service worker generation (`vite-plugin-pwa` queda igual).
- Lógica de offline (`OfflineIndicator`, IndexedDB).
- Estrategia de caching de Workbox.

## Orden de ejecución

1. `vite.config.ts`: agregar `define: { __APP_VERSION__: ... }`.
2. `src/vite-env.d.ts`: declarar `__APP_VERSION__`.
3. `src/lib/appVersion.ts`: crear helper `isStaleVersionError` + export `APP_VERSION`.
4. `src/components/UpdateAvailableBanner.tsx`: crear banner.
5. `src/main.tsx`: cambiar lógica del SW para emitir evento en vez de auto-reload.
6. `src/App.tsx`: montar `<UpdateAvailableBanner />`.
7. `src/pages/Inscripcion.tsx`, `src/pages/MiEquipo.tsx`, `src/pages/RegistrarCaptura.tsx`: usar `isStaleVersionError` en los catch.
8. Probar manualmente: publicar, abrir en una pestaña vieja, publicar otra vez → debe aparecer el banner.

