

## Plan: Corregir Duplicación de Capturas Offline

### Problema Raíz

Hay **dos escenarios** que causan capturas duplicadas:

1. **Insert online exitoso + error de red en la respuesta**: La captura se inserta en el servidor (línea 204), pero la respuesta se pierde por mala señal. El `catch` detecta un error de red (línea 272) y guarda la misma captura en la cola offline. Al sincronizar, el check de idempotencia usa una ventana de ±5 segundos comparando `created_at`, pero el reloj del servidor y del cliente pueden diferir, causando que no detecte el duplicado.

2. **Insert online exitoso + fallo parcial en media**: Si el insert de la captura funciona pero falla la subida de archivos con error de red, el catch guarda todo en la cola offline. Ahora la captura existe en el servidor con un UUID, y la cola offline genera un UUID diferente (`normalizedCapturaId`), creando un segundo registro.

### Solución (3 cambios)

#### 1. En `RegistrarCaptura.tsx` — Evitar guardar offline si ya se insertó online
En el bloque `catch` (línea 269-288), antes de llamar `saveOfflineCaptura`, verificar si la captura ya fue creada en el servidor consultando con los mismos criterios. Si ya existe, solo guardar los archivos pendientes en la cola, no la captura completa.

#### 2. En `useOffline.ts` — Ampliar ventana de idempotencia y usar `upsert`
- Ampliar la ventana de detección de duplicados de **5 segundos a 60 segundos** para cubrir diferencias de reloj cliente/servidor
- Cambiar el `insert` por `upsert` con `onConflict: 'id'` para que si el ID ya existe, no falle ni duplique
- Agregar una segunda verificación buscando por `id = normalizedCapturaId` directamente, antes del check por ventana de tiempo

#### 3. En `RegistrarCaptura.tsx` — Guardar el ID del servidor cuando el insert online funciona
En el bloque catch de error de red, si `captura` ya tiene un valor (el insert fue exitoso), usar ese `captura.id` como ID de la entrada offline para que el sync lo reconozca como duplicado por ID exacto.

### Archivos a modificar
- `src/pages/RegistrarCaptura.tsx` — mejorar catch block para detectar insert previo exitoso
- `src/hooks/useOffline.ts` — ampliar ventana de idempotencia + usar upsert + check por ID directo

### Detalles técnicos

```text
Flujo actual (con bug):
  Online insert OK → response lost → catch(network) → saveOffline(new ID)
  → sync: check ±5s window → miss (clock skew) → INSERT → DUPLICATE

Flujo corregido:
  Online insert OK → captura.id exists → catch(network) → 
    skip saveOffline for captura (already in DB)
    only queue pending media uploads

  OR if insert truly failed:
  → saveOffline(new ID) → sync: check by ID first → 
    check ±60s window → upsert → NO DUPLICATE
```

