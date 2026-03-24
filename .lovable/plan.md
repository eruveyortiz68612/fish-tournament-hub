

## Diagnóstico: "No se puede conectar al servidor" en móvil

### Causa raíz

Los auth logs muestran que los logins SÍ llegan al servidor exitosamente (status 200). El problema es una **condición de carrera entre dos requests en vuelo simultáneamente**:

1. Al montar Auth.tsx, `checkSession` llama `supabase.auth.getSession()` que internamente intenta **refrescar el token** si está expirado — esta request HTTP queda colgada en el fondo aunque el timeout de 5s la "descarte" en JS (el request HTTP sigue vivo)
2. Cuando el usuario presiona "Iniciar Sesión", `signInWithPassword` hace OTRA request al mismo servidor
3. En móvil, los navegadores limitan las conexiones concurrentes por dominio (~6). Si `getSession` no se canceló realmente y hay otras requests (connectivity check, etc.), `signInWithPassword` se encola y el timeout de 8 segundos se dispara antes de que responda
4. El usuario ve: "No se pudo conectar al servidor"

En computadora funciona porque la conexión es más rápida y las requests concurrentes se manejan sin problema.

### Solución

Cambios en `src/pages/Auth.tsx`:

1. **Usar `AbortController` para cancelar realmente el `getSession` cuando haga timeout** — así libera la conexión HTTP para que `signInWithPassword` pueda ejecutarse sin competir
2. **Aumentar el timeout de login de 8s a 15s** — los auth logs muestran que el server responde en <200ms, así que 15s es suficiente margen para móvil sin ser excesivo
3. **Agregar un `AbortController` global** que cancele cualquier request pendiente cuando el usuario presione login — evita que requests de `checkSession` interfieran
4. **Mejorar el mensaje de error** para dar al usuario opción de reintentar sin recargar

### Cambios en `src/hooks/useOffline.ts`:

5. **Agregar timeout al connectivity check** y reducirlo de 3s a 2s para que no compita con el login por conexiones

### Detalle técnico

```text
Antes (carrera de requests):
  [mount] getSession() ──────────────────> (colgado, no se cancela)
  [mount] checkRealConnectivity() ──────> (3s timeout)
  [click] signInWithPassword() ─> se encola ─> timeout 8s ─> ERROR

Después (limpieza de requests):
  [mount] getSession() ──> timeout 5s ──> AbortController.abort() (cancela HTTP)
  [click] signInWithPassword() ──> conexión libre ──> responde OK
```

### Archivos a modificar
- `src/pages/Auth.tsx` — AbortController en checkSession, timeout 15s en login, retry UX
- `src/hooks/useOffline.ts` — reducir timeout de connectivity check

