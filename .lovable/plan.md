

## Plan: Fix bootstrap colgado — la app se queda en "Cargando información..." indefinidamente

### Causa raíz

En `Layout.tsx` línea 119, `supabase.auth.getSession()` no tiene timeout. En conexiones inestables (WiFi débil, red móvil lenta), esta llamada se queda colgada indefinidamente. Como `bootstrapComplete` solo se pone en `true` después de que termine (línea 136), la pantalla de carga bloquea toda la app para siempre.

Además, `fetchProfile`, `fetchRoles` y `checkInscription` dentro de `hydrateAuthenticatedUser` (líneas 162-199) tampoco tienen timeout — si alguna se cuelga, el bootstrap nunca termina.

### Solución

**Archivo: `src/components/Layout.tsx`**

1. **Timeout global al bootstrap completo** — Si todo el proceso tarda más de 8 segundos, forzar `setBootstrapComplete(true)` con los datos que se tengan (del caché o parciales). El usuario podrá usar la app aunque falte algo.

2. **Timeout individual en `getSession()`** — Envolver en `Promise.race` con timeout de 5s. Si falla, ir directo al caché.

3. **Timeout en `hydrateAuthenticatedUser`** — Las 3 llamadas paralelas (`fetchProfile`, `fetchRoles`, `checkInscription`) ya usan `Promise.allSettled`, pero cada una puede colgarse. Agregar timeout de 4s a cada una con fallback a caché.

4. **Mostrar botón "Continuar sin conexión"** después de 5 segundos en la pantalla de carga, para que el usuario pueda forzar la entrada con datos cacheados si el bootstrap se tarda demasiado.

### Cambios específicos

```text
bootstrapLayout():
  - Envolver todo en Promise.race con timeout de 8s
  - Si timeout: loadCachedUserData() + setBootstrapComplete(true)

getSession() (línea 119):
  - Promise.race con timeout 5s
  - Si timeout: return false (irá al caché)

hydrateAuthenticatedUser (línea 75):
  - Cada fetch con Promise.race timeout 4s
  - Si timeout individual: ese dato se queda sin cargar (ya tiene defaults)

Pantalla de carga (línea 225-234):
  - Agregar estado showSkipButton con setTimeout de 5s
  - Mostrar botón "Continuar" que llama loadCachedUserData() + setBootstrapComplete(true)
```

### Archivos a modificar
- `src/components/Layout.tsx`

