
Objetivo: hacer posible que la app abra sin internet después de haber sido cargada al menos una vez con conexión.

Diagnóstico real
- El problema ya no está solo en el login offline.
- La captura muestra un error del navegador (`ERR_TIMED_OUT`) antes de que React arranque.
- Eso significa que el navegador ni siquiera logra descargar `index.html`, así que el código de `Auth.tsx`, `Layout.tsx` y el caché de sesión nunca se ejecutan.
- Hoy el proyecto tiene persistencia offline en IndexedDB para datos/sesión, pero no tiene la app shell offline: no hay PWA configurada en `vite.config.ts`, no se registra service worker en `src/main.tsx`, y tampoco hay manifest/caché de navegación.

Qué voy a implementar
1. Activar la app como PWA real
- Configurar `vite-plugin-pwa` en `vite.config.ts`.
- Generar un service worker con precache del app shell.
- Agregar `navigateFallback` para que cualquier ruta (`/`, `/auth`, `/mi-equipo`, etc.) cargue la SPA desde caché cuando no haya internet.

2. Registrar el service worker en producción
- Actualizar `src/main.tsx` para registrar el service worker en producción.
- Mantener la limpieza de service workers solo para preview/dev, sin romper producción.

3. Agregar manifest e iconos PWA
- Crear el manifest de la app con nombre, short name, theme/background y modo standalone.
- Reutilizar los assets existentes del proyecto para íconos si son suficientes, o definir los mínimos necesarios.

4. Asegurar experiencia offline de navegación
- Precachear `index.html`, assets del build y rutas estáticas críticas.
- Agregar fallback offline para navegación inicial si algún recurso no está disponible aún.
- Con esto, al abrir la URL sin internet después de una visita online previa, el navegador servirá la app desde caché en lugar de mostrar la pantalla de timeout.

5. Mantener y conectar la lógica offline que ya existe
- Dejar funcionando la recuperación de sesión cacheada en `Auth.tsx` y `Layout.tsx`.
- Una vez que la app sí pueda arrancar offline, esa lógica será la que permita entrar con la sesión guardada.

Archivos a tocar
- `vite.config.ts`
- `src/main.tsx`
- `index.html`
- probablemente nuevos archivos PWA/manifest en `public/` si hacen falta

Resultado esperado
- Si el usuario abre la app por primera vez sin internet: no es posible garantizar acceso completo, porque nada está cacheado todavía.
- Si el usuario ya abrió la app al menos una vez con internet y el service worker quedó instalado: podrá volver a abrirla sin internet y entrar usando la sesión local guardada.

Validación que haré al implementarlo
- Probar carga online inicial para instalar caché.
- Recargar con conexión desactivada.
- Confirmar que la URL publicada abre la app en vez de mostrar `ERR_TIMED_OUT`.
- Confirmar que después de abrir offline, la sesión cacheada permite entrar sin error.
- Revisar que rutas internas también funcionen offline con fallback de navegación.

Detalle técnico
```text
Hoy:
Internet OFF
-> navegador pide index.html
-> falla la red
-> muestra ERR_TIMED_OUT
-> React nunca inicia
-> IndexedDB/session cache no ayudan

Después:
Primera visita online
-> service worker instala y cachea app shell

Internet OFF
-> navegador pide index.html/ruta SPA
-> service worker responde desde caché
-> React inicia
-> Auth/Layout leen sesión cacheada
-> usuario entra a la app
```
