## Problema

En el preview se ven las estadísticas del **Torneo MDG Jr 2026** (42 participantes, 171 capturas), pero ese torneo ya está marcado como `finalizado=true` en la base de datos. El torneo vigente es **Torneo MDG Rey de Plata 2026 (Sábalo)**, que está `activo=true, finalizado=false`.

La causa es el caché offline (IndexedDB):

- `AppBootstrapContext` cachea torneos con `offline.cacheTorneoData()` pero **nunca actualiza ni elimina los torneos antiguos**.
- `loadCachedTorneo()` busca cualquier torneo con `activo && !finalizado` en el caché. El Jr fue cacheado antes de la migración con esos flags, así que sigue apareciendo como vigente.
- Si la consulta online a `fetchTorneoActivo` se demora (timeout de 4s) o falla, se cae al caché y se muestra el Jr.
- `DashboardStats` confía 100% en `torneoActivo` del bootstrap, así que pinta los datos del Jr.

## Solución

### 1. Refrescar el caché de torneos en cada bootstrap online

En `src/context/AppBootstrapContext.tsx`, cuando estamos online:

- Reemplazar la consulta puntual de `fetchTorneoActivo` por una que traiga **todos los torneos no de prueba** (mismos campos), y luego seleccionar el activo+no finalizado.
- Antes de cachear, limpiar el caché previo de torneos (o sobrescribirlo completo) para que torneos finalizados dejen de aparecer como vigentes en sesiones offline futuras.
- Mantener `loadCachedTorneo()` con el filtro `activo && !finalizado` (ya correcto).

### 2. Endurecer la selección del torneo vigente

- Donde se asigna `torneoActivo` en el estado, validar explícitamente `!torneo.finalizado` antes de aceptarlo (defensa en profundidad por si el caché trae algo viejo).
- Si el caché solo contiene torneos finalizados, dejar `torneoActivo = null` para que `DashboardStats` muestre "No hay torneo activo" en lugar de stats obsoletas.

### 3. `DashboardStats` no debe renderizar datos de torneos finalizados

En `src/components/DashboardStats.tsx`:

- Tratar `torneoActivo?.finalizado === true` igual que "no hay torneo activo": mostrar el placeholder vacío.
- Mantener el resto del componente intacto.

## Resultado esperado

- En el preview, "Estadísticas del Torneo" mostrará al **Torneo MDG Rey de Plata 2026 (Sábalo)** con sus métricas (probablemente todas en 0 al inicio).
- El Jr 2026 deja de aparecer como activo aunque haya estado cacheado.
- Si en el futuro se cierra el Sábalo y aún no hay otro vigente, las tarjetas mostrarán "No hay torneo activo" en lugar de datos del torneo cerrado.

## Detalles técnicos

Archivos a tocar:

- `src/context/AppBootstrapContext.tsx` — refrescar caché completo de torneos al estar online; filtrar `finalizado` al asignar `torneoActivo`.
- `src/lib/offlineDB.ts` / helper `offline.cacheTorneoData` — añadir (o usar si ya existe) un método para reemplazar la lista cacheada de torneos en lugar de hacer upsert puntual.
- `src/components/DashboardStats.tsx` — branch de "no hay torneo activo" cuando `torneoActivo.finalizado === true`.

Sin cambios de DB ni de RLS.
