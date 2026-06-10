# Arreglar app pegada en versión vieja (escritorio web)

## Qué está pasando

En el teléfono (PWA instalada) sí apareció el banner "Actualizar app" porque el service worker detectó la nueva versión y mostró el aviso. En la computadora, cuando abres la web, sigues viendo la versión vieja **sin que aparezca el banner de actualización**.

Causa: la configuración actual del service worker (vite-plugin-pwa) trata al `index.html` como un archivo precacheado y lo sirve desde el cache antes de tocar la red (`navigateFallback: "index.html"` + precache). Resultado: el navegador entrega la versión vieja del HTML, ese HTML pide los `.js` viejos que también están en cache, y el chequeo de "hay versión nueva" no llega a correr en esa primera visita. Solo se actualiza si recargas varias veces o cierras y vuelves a abrir el navegador.

## Qué se va a cambiar

Solo se toca `vite.config.ts` (config del PWA). No se cambia lógica de la app, ni rutas, ni base de datos, ni el banner de "Actualizar ahora" que ya tienes.

1. **HTML siempre desde la red primero** (NetworkFirst para navegaciones)
   - Quitar `navigateFallback: "index.html"` y sus allow/denylist actuales.
   - Agregar una regla de runtime caching para navegaciones (`request.mode === "navigate"`) con `NetworkFirst`, `networkTimeoutSeconds: 3`, excluyendo `/~oauth`, `/docs/` y `.pdf`.
   - Efecto: cada vez que abras la página, el navegador intenta traer el HTML nuevo. Si hay internet (caso normal en compu), recibe la versión nueva al instante. Si no hay internet, cae al cache (sigue funcionando offline).

2. **Limpiar caches viejos automáticamente**
   - Activar `cleanupOutdatedCaches: true` en workbox para que el SW borre precaches de versiones anteriores al activarse.

3. **Mantener el flujo de "Actualizar ahora"**
   - Se queda `registerType: "prompt"`, `skipWaiting: false`, `clientsClaim: false` y el banner `UpdateAvailableBanner` tal cual. La diferencia es que ahora el HTML nuevo llega en la primera carga, así que el SW nuevo se descubre de inmediato y el banner aparece sin tener que recargar varias veces.

4. **Sin tocar el resto**
   - Las reglas de Supabase REST, Google Fonts y PDFs se quedan igual.
   - El service worker de mensajería / notificaciones (si existiera) no se toca.
   - No se borra el SW actual de los usuarios ya instalados: con `cleanupOutdatedCaches` y NetworkFirst en navegaciones, su próxima visita ya va a traer la versión nueva sola.

## Cómo lo vas a notar

- En tu computadora: abres `torneosmastersdelgolfo.lovable.app`, recargas una vez (Ctrl+R normal, no hace falta Ctrl+Shift+R) y ya deberías ver los cambios. En visitas siguientes, los cambios aparecen sin tener que hacer nada.
- En el teléfono / PWA instalada: sigue saliendo el banner "Actualizar app" igual que hoy.

## Detalles técnicos (para referencia)

Cambio aproximado en `vite.config.ts` dentro de `workbox`:

```text
- navigateFallback: "index.html"
- navigateFallbackAllowlist: [...]
- navigateFallbackDenylist: [...]
+ cleanupOutdatedCaches: true
+ runtimeCaching: [
+   { navigations -> NetworkFirst, 3s timeout, excluye /~oauth, /docs/, *.pdf },
+   ...reglas actuales (fonts, supabase rest, pdfs)
+ ]
```

Después de aplicar el cambio te pediré publicar el proyecto para que llegue a producción.
