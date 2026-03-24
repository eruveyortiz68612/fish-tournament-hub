

## Plan: Funcionalidad Offline Completa para Pescadores

### Problema actual
La app tiene infraestructura offline (IndexedDB, cola de sincronización, indicador de conexión) pero hay varias brechas que impiden su uso real sin internet:

1. **Autenticación falla offline** - `checkAuth()` llama a Supabase y redirige a `/auth` si no hay respuesta
2. **Solo sincroniza capturas** - La cola solo maneja tipo `'captura'`, un solo archivo media
3. **Páginas principales no tienen fallback offline** - Index.tsx y Layout.tsx hacen queries a Supabase sin alternativa
4. **OfflineBadge no siempre visible** - Está en Layout pero no se muestra proactivamente

### Cambios propuestos

#### 1. Sesión de usuario persistente offline
- Modificar `Layout.tsx` y páginas protegidas para cachear la sesión del usuario en `user_cache` de IndexedDB
- Cuando no hay conexión, usar la sesión cacheada en lugar de redirigir a `/auth`
- Cachear también el perfil y roles del usuario

#### 2. Cacheo proactivo de datos al estar online
- En `Index.tsx`: cuando se cargan torneos exitosamente, guardarlos en IndexedDB automáticamente
- En `RegistrarCaptura.tsx`: ya tiene fallbacks parciales, completar los que faltan
- En `Leaderboard.tsx`: cachear datos del leaderboard al cargarlos

#### 3. Fallbacks offline en páginas clave
- **Index.tsx**: si está offline, mostrar torneos cacheados con un banner "Datos guardados localmente"
- **RegistrarCaptura.tsx**: mejorar el flujo para que `checkAuth` no falle offline (usar sesión cacheada)
- **MiEquipo.tsx**: mostrar datos cacheados del equipo

#### 4. Soporte multi-media en sync queue
- Actualizar `OfflineCaptura` para soportar múltiples archivos (array de blobs)
- Actualizar `syncCaptura` para subir todos los archivos, no solo el primero

#### 5. OfflineBadge global mejorado
- Asegurar que `OfflineBadge` se muestre siempre que haya elementos pendientes o esté offline
- Agregar botón de "Sincronizar ahora" en el badge flotante

### Archivos a modificar
- `src/lib/offlineDB.ts` - Agregar stores para sesión/perfil/roles
- `src/hooks/useOffline.ts` - Agregar funciones de cache de sesión y multi-media
- `src/components/Layout.tsx` - Cache de sesión y fallback offline
- `src/pages/Index.tsx` - Cache de torneos y fallback offline
- `src/pages/RegistrarCaptura.tsx` - Mejorar auth offline
- `src/pages/MiEquipo.tsx` - Fallback con datos cacheados
- `src/components/OfflineIndicator.tsx` - Mejorar badge flotante

### Flujo del pescador
1. El pescador abre la app **con internet** - la app cachea automáticamente: sesión, torneo activo, equipo, leaderboard
2. Se va a pescar **sin internet** - la app detecta que está offline y usa datos cacheados
3. Registra capturas con fotos - se guardan en IndexedDB con todos los archivos
4. Regresa a zona con señal - la app detecta conexión y sincroniza automáticamente todas las capturas pendientes

