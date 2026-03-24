

## Plan: Login offline con email y contraseña

### Problema
Hoy, aunque exista una sesión cacheada, el usuario ve "Necesitas estar en línea para iniciar sesión" y el login offline solo funciona si hay sesión cacheada sin importar qué credenciales ponga. El usuario quiere poder escribir su email y contraseña sin internet y entrar.

### Solución
Guardar un hash de las credenciales (email + contraseña) en IndexedDB cada vez que el usuario inicia sesión online exitosamente. Cuando esté offline, verificar las credenciales ingresadas contra el hash almacenado usando Web Crypto API (SHA-256). Si coinciden y hay sesión cacheada, permitir la entrada.

### Archivos a modificar

1. **`src/lib/offlineDB.ts`**
   - Agregar funciones `saveCredentialHash(email, hash)` y `getCredentialHash(email)` que almacenen/lean del store `user_cache` con key `cred_{email}`.

2. **`src/pages/Auth.tsx`**
   - Crear función `hashCredentials(email, password)` usando `crypto.subtle.digest('SHA-256', ...)`.
   - En `handleSignIn` exitoso (online): guardar el hash de las credenciales en IndexedDB.
   - En `handleSignIn` offline: verificar el hash ingresado contra el almacenado. Si coincide y hay sesión cacheada para ese email, navegar a `/`.
   - Cambiar el banner offline de "Necesitas estar en línea" a "Modo offline. Puedes entrar con credenciales guardadas."

### Flujo
```text
Login online exitoso:
  hash(email + password) → guardar en IndexedDB

Login offline:
  hash(email + password) → comparar con IndexedDB
  Si coincide + hay sesión cacheada → navegar a /
  Si no coincide → "Credenciales incorrectas"
  Si no hay hash guardado → "Nunca has iniciado sesión en este dispositivo"
```

### Seguridad
- Se usa SHA-256 con salt (email) para el hash. No se almacena la contraseña en texto plano.
- El hash solo sirve para verificación local; la sesión real viene del cache de Supabase.

