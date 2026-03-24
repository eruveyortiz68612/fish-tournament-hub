

# Plan: Funcionalidad Offline Completa para Pescadores — COMPLETADO ✅

## Cambios implementados

### 1. Sesión de usuario persistente offline
- `offlineDB.ts`: Agregado store `session_cache` (DB_VERSION 2) con métodos `cacheSession`, `getCachedSession`, `clearSession`
- `useOffline.ts`: Nuevas funciones `cacheSession`, `getCachedSession`, `getCachedProfile`, `getCachedRoles`, `clearCachedSession`
- `Layout.tsx`: Al autenticarse, cachea sesión/perfil/roles. Offline usa datos cacheados sin redirigir a `/auth`
- `RegistrarCaptura.tsx`: `checkAuth` usa sesión cacheada cuando está offline

### 2. Cacheo proactivo de datos al estar online
- `Index.tsx`: Cachea todos los torneos activos al cargarlos exitosamente
- `MiEquipo.tsx`: Cachea equipo/participantes/inscripción completa al cargar

### 3. Fallbacks offline en páginas clave
- `Index.tsx`: Si falla la carga, muestra torneos cacheados con banner amarillo "Datos guardados localmente"
- `MiEquipo.tsx`: Si está offline, muestra datos cacheados del equipo con banner
- `RegistrarCaptura.tsx`: Usa sesión cacheada para no redirigir a auth

### 4. Soporte multi-media en sync queue
- `OfflineCaptura`: Nuevos campos `media_blobs[]` y `media_filenames[]`
- `syncCaptura`: Sube TODOS los archivos media (no solo el primero), inserta en `captura_media`
- `saveOfflineCaptura`: Acepta `File[]` en lugar de un solo `File`
- `RegistrarCaptura.tsx`: Pasa todos los archivos al guardar offline

### 5. OfflineBadge global mejorado
- Badge flotante ahora es un botón clickeable que dispara sincronización manual
- Muestra texto descriptivo ("X pendientes", "Sin conexión", "Sincronizando...")
- Hover/active states para mejor feedback táctil
