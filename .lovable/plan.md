

## Plan: Corregir ingreso offline a la app

### Problema
Cuando el usuario abre la app sin internet, `Auth.tsx` llama `supabase.auth.getSession()` que lanza un error "failed to fetch". El código no tiene `.catch()`, así que nunca llega a verificar la sesión cacheada en IndexedDB. El usuario ve el error y no puede entrar.

### Solución
Envolver la llamada a `getSession()` en `Auth.tsx` con un try/catch. Si falla (sin internet), verificar la sesión cacheada en IndexedDB. Si existe una sesión cacheada, redirigir al usuario a la página principal.

### Archivo a modificar
- **`src/pages/Auth.tsx`**: Agregar try/catch alrededor de `supabase.auth.getSession()` en el `useEffect`. Si hay error de red, usar `getCachedSession()` como fallback y navegar a `/` si existe sesión cacheada.

### Cambio específico
```typescript
const checkSession = async () => {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      navigate("/");
      return;
    }
  } catch {
    // Network error - check cached session
  }

  // If offline or no active session, check cache
  if (!isOnline) {
    const cached = await getCachedSession();
    if (cached) {
      navigate("/");
      return;
    }
  }
};
```

Esto permite que un usuario que previamente inició sesión con internet pueda seguir usando la app cuando pierde conexión.

