## Problema confirmado

Análisis de la BD revela **3 capturas sin ningún archivo** en el torneo activo (rechazadas por jueces con "no hay imagen") y **todas las capturas con `media_url = NULL`** aunque sí tengan registros en `captura_media`.

Causas raíz en `src/pages/RegistrarCaptura.tsx`:

1. **Falla silenciosa**: Si `supabase.storage.upload()` falla (timeout móvil, video pesado), el loop hace `console.error` + `continue`, luego solo muestra `toast.warning`. La captura ya quedó en DB sin media y el usuario no entiende el problema.
2. **UPDATE bloqueado por RLS**: El `update({ media_url })` después del primer upload falla silenciosamente porque la política de `capturas` solo permite UPDATE a JUEZ/OPERACIONES/ADMIN, no al usuario que la creó.
3. **Sin reintentos**: Un solo intento de upload; en redes inestables = captura sin foto.
4. **Sin rollback**: Si todos los uploads fallan, la captura queda huérfana en la BD (basura para los jueces).

## Cambios propuestos

### 1. `src/pages/RegistrarCaptura.tsx` — flujo de subida robusto

- **Subir archivos PRIMERO, insertar captura DESPUÉS**: Cambiar el orden para que la captura solo se inserte si al menos un archivo se subió correctamente. Evita capturas huérfanas sin media.
- **Reintentos con backoff**: Wrapper `uploadWithRetry()` que reintenta hasta 3 veces con delay creciente (1s, 2s, 4s) ante errores de red.
- **Tracking de fallos**: Contador `failedUploads` y array `failedFiles`. Si TODOS fallan → no insertar captura, mostrar error claro y mantener archivos en el form para reintentar. Si fallan algunos → insertar captura con los que sí subieron y avisar específicamente cuáles fallaron.
- **Mover update de `media_url` a un trigger DB** (ver paso 3) — eliminar el UPDATE desde cliente que falla por RLS.
- **Mejorar mensajes**: Toast con `duration: 8000` y descripción específica (`"3 de 5 archivos subidos. Vuelve a intentar con los 2 restantes"`).

### 2. Migración SQL — política RLS y trigger para `media_url`

Crear migración con:
- **Política UPDATE limitada en `capturas`**: Permitir al creador del equipo actualizar SOLO el campo `media_url` mientras la captura esté en estado `REPORTADO`. Alternativa más simple y preferible:
- **Trigger en `captura_media`**: `AFTER INSERT` que hace `UPDATE capturas SET media_url = NEW.media_url WHERE id = NEW.captura_id AND media_url IS NULL`. Así se mantiene el campo legacy sincronizado sin depender del cliente y sin abrir RLS.
- **Backfill**: `UPDATE capturas SET media_url = (primer media_url de captura_media)` para corregir los registros actuales.

### 3. Manejo offline ya está bien

El path offline (`saveOfflineCaptura` + sync queue en `offlineDB.ts`) ya maneja la subida diferida correctamente, no requiere cambios.

### 4. UI feedback durante subida

- Mostrar progreso por archivo en `MultiMediaUploader` (estado `uploading | success | failed` por cada media).
- Botón "Reintentar archivos fallidos" si hay algunos en estado `failed`.

## Archivos a editar

- `src/pages/RegistrarCaptura.tsx` — refactor del `handleSubmit` con upload-first + retries + tracking.
- `src/components/captura/MultiMediaUploader.tsx` — añadir estado `uploadStatus` por archivo y prop opcional para mostrarlo.
- Nueva migración SQL — trigger para sincronizar `media_url` + backfill.

## Resultado esperado

- Cero capturas con `media_count = 0` (no se inserta captura si no hay al menos un archivo subido).
- `media_url` siempre poblado cuando hay media (vía trigger).
- Usuario ve exactamente qué archivos fallaron y puede reintentar sin perder la captura.
- Resiliente a redes móviles inestables (torneos en sitio).
