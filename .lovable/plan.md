

## Diagnóstico

La captura de pantalla confirma que **el bootstrap global SÍ terminó** (por eso ya se ve el menú y el contenido de la página). El problema es que `Index.tsx` y `DashboardStats.tsx` siguen haciendo **sus propias consultas independientes a Supabase** después del bootstrap, y esas se quedan colgadas en conexión lenta:

- `Index.tsx` línea 46: `fetchTorneos()` — consulta independiente que ignora el `torneoActivo` ya cargado por bootstrap
- `DashboardStats.tsx` línea 58: hace 4 consultas secuenciales a Supabase (torneo, inscripciones, capturas x3), todas sin timeout

Esto causa el "Cargando torneos..." permanente y los skeleton loaders que se ven en la captura.

**Además**: es posible que la versión publicada no tenga los cambios recientes. Necesitas **publicar** para que el PWA los reciba.

---

## Plan de corrección

### 1. `src/pages/Index.tsx` — Usar torneo del bootstrap, no consultar de nuevo

- Si `torneoActivo` ya viene del bootstrap, usarlo directamente como la lista de torneos (es uno solo por regla de negocio)
- Solo hacer `fetchTorneos()` como refresco secundario, con timeout de 4s y fallback al dato del bootstrap
- Cambiar el estado `loading` para que inicie en `false` si ya hay torneo del bootstrap

### 2. `src/components/DashboardStats.tsx` — Usar torneo del bootstrap + timeouts

- Importar `useAppBootstrap` y usar `torneoActivo` en vez de consultar torneo de nuevo
- Envolver las consultas de stats en `withTimeout` de 4s
- Si fallan, mostrar "—" en vez de skeleton infinito
- No suscribirse a realtime si está offline

### 3. Recordatorio de publicación

Los cambios solo llegan al PWA móvil cuando publicas. El service worker del PWA sirve la versión cacheada hasta que detecta una nueva publicación.

---

### Archivos a modificar
1. `src/pages/Index.tsx` — Usar `torneoActivo` del bootstrap como dato inicial, fetch secundario con timeout
2. `src/components/DashboardStats.tsx` — Usar torneo del bootstrap, timeouts en queries, fallback visual

