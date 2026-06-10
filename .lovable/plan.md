El problema ya no parece ser solo caché de versión: la app tiene una sesión offline guardada en IndexedDB. Si el cierre de sesión no limpia todo lo asociado al usuario, el bootstrap vuelve a cargar ese usuario desde caché y parece que Chrome “se queda pegado”.

Plan de corrección:

1. Endurecer el cierre de sesión
- Cambiar `signOut()` para que cierre la sesión del backend y además borre la sesión local.
- Limpiar tokens `sb-*-auth-token` del `localStorage` por seguridad.
- Limpiar `sessionStorage` relacionado con sesión/actualización.
- Borrar la sesión offline guardada en IndexedDB para que no pueda reconstruir el usuario al volver a abrir la app.

2. Separar “cache offline” de “usuario activo”
- Mantener datos offline útiles del torneo si aplica, pero no permitir que `loadCachedUser()` restaure un usuario después de que el usuario presionó “Cerrar sesión”.
- Agregar una bandera local tipo `mdg-user-signed-out=1`.
- Si esa bandera existe, el bootstrap no debe usar `session_cache` para entrar automáticamente.
- Al iniciar sesión correctamente, quitar esa bandera.

3. Agregar una opción interna de desvinculación total
- Crear una función reutilizable de “limpiar identidad local” para borrar sesión backend, tokens, sesión offline y credenciales offline del usuario actual.
- Usarla desde “Cerrar Sesión”.
- Dejar `?resetApp=1` como herramienta extrema, pero ya no depender de eso para cerrar sesión.

4. Ajustar login offline
- El login offline solo debe funcionar si el usuario escribe email/contraseña.
- Nunca debe entrar automáticamente por caché si antes se cerró sesión.

Resultado esperado:
- Si cierras sesión, al abrir solo la URL de la app debe aparecer la pantalla de login.
- Chrome ya no podrá “revivir” tu usuario desde IndexedDB/localStorage.
- Las actualizaciones pueden seguir preservando sesión cuando corresponde, pero el logout será definitivo.