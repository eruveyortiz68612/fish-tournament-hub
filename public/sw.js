// Publicación temporal de recuperación.
// Sustituye al app-shell anterior en la misma ruta, elimina solo sus cachés
// Workbox y se desregistra. No toca IndexedDB, Storage ni la sesión.
function isMastersWorkboxCache(name) {
  const isWorkboxBucket = /(^|-)precache-v\d+-|(^|-)runtime-|(^|-)googleAnalytics-/.test(name);
  return isWorkboxBucket && name.endsWith(self.registration.scope);
}

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      const cacheNames = await caches.keys();
      const appCacheNames = cacheNames.filter(isMastersWorkboxCache);
      await Promise.allSettled(appCacheNames.map((name) => caches.delete(name)));
      await self.clients.claim();
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      await Promise.allSettled(windows.map((client) => client.navigate(client.url)));
    } finally {
      await self.registration.unregister();
    }
  })());
});