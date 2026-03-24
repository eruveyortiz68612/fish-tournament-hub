

## Diagnóstico: Login se congela en teléfono pero no en computadora

### Problema real identificado

Hay dos problemas en `Auth.tsx` que causan el congelamiento en móvil:

1. **`useEffect` tiene `isOnline` en el array de dependencias (línea 62)**. Cuando `checkRealConnectivity()` resuelve y cambia `isOnline` de `true` a su valor real, el `useEffect` se vuelve a ejecutar. Esto llama `checkSession()` otra vez y crea un nuevo listener de `onAuthStateChange` mientras el anterior se está limpiando. En móvil con JS más lento, esto causa una condición de carrera: el usuario presiona login, pero el efecto re-ejecutándose interfiere con el flujo.

2. **`supabase.auth.getSession()` en `checkSession` no tiene timeout (línea 34)**. En móvil, si Supabase intenta refrescar un token expirado internamente, esta llamada puede colgarse. Mientras tanto el usuario presiona "Iniciar Sesión", el `handleSignIn` intenta funcionar, pero la sesión check en segundo plano puede causar un `navigate("/")` inesperado que deja el estado inconsistente (loading true pero ya navegó).

3. **El `finally { setLoading(false) }` puede no ejecutarse si `navigate()` se dispara desde el `onAuthStateChange` listener antes de que `handleSignIn` termine**, desmontando el componente y dejando el botón en "Cargando..." visualmente.

### Solución

Cambios en `src/pages/Auth.tsx`:

1. **Quitar `isOnline` del array de dependencias del `useEffect`** para que `checkSession` solo se ejecute una vez al montar el componente, no cada vez que cambia el estado de conectividad.

2. **Agregar timeout de 5 segundos a `supabase.auth.getSession()`** en `checkSession` para evitar que se cuelgue en móvil.

3. **Agregar un flag `isMounted` ref** para evitar llamar `setLoading(false)` o `navigate()` después de que el componente se desmonte.

4. **Agregar `console.log` en puntos clave del flujo de login** para poder depurar si el problema persiste en producción.

### Archivo a modificar
- `src/pages/Auth.tsx`

### Detalle de cambios

```text
useEffect cambios:
  - deps: [navigate, isOnline] → [navigate]
  - getSession() envuelto en Promise.race con 5s timeout
  - Agregar isMounted ref para proteger setState/navigate

handleSignIn cambios:
  - Verificar isMounted antes de setLoading(false) en finally
  - Agregar console.logs para debug
```

