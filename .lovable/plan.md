Diagnóstico corto:

Lo que cambió fue que la app dejó de ser solo una página web “normal” y ahora tiene dos capas persistentes del navegador:

1. Un service worker/PWA que puede seguir sirviendo una versión anterior.
2. IndexedDB/localStorage con sesión offline, perfil, roles y tokens.

Antes, al hacer push el navegador pedía el bundle nuevo y el cambio aparecía casi inmediato. Con PWA/offline, Chrome puede abrir primero lo que tiene guardado. Además, como hay una sesión cacheada por usuario, parece que la versión vieja queda “enganchada” a tu usuario: la app arranca con tu identidad local antes de obligarse a validar la versión nueva.

Plan de corrección:

1. Separar versión de app de identidad de usuario
- El chequeo de versión debe correr antes de restaurar sesión, perfil, roles o datos offline.
- Si el build local no coincide con el build publicado, la app no debe entrar con ningún usuario cacheado.
- La actualización debe preservar sesión solo si el build ya es válido; si detecta perfil atorado, debe limpiar identidad local.

2. Agregar una reparación fuerte de “identidad local”
- Crear una función reutilizable para borrar todo lo que ata este navegador a un usuario: tokens `sb-*-auth-token`, sesión offline, perfil/roles cacheados, credenciales offline y flags de usuario.
- No borrar necesariamente capturas pendientes o datos críticos del torneo salvo en `?resetApp=1`.
- Usar esta limpieza en logout y en recuperación de versión atorada.

3. Corregir IndexedDB para que sí pueda borrar identidad
- Hoy solo existe `clearSession()`, pero no hay limpieza completa de `user_cache`/credenciales por usuario desde logout.
- Agregar métodos específicos: limpiar sesión, limpiar credenciales offline y limpiar cache de usuario sin tocar capturas pendientes.

4. Cambiar el bootstrap
- Si existe `mdg-user-signed-out=1`, no debe llamar `getSession()`, no debe restaurar cache y debe permanecer anónimo.
- Si hay mismatch de versión o reparación pendiente, debe limpiar identidad local antes de montar la app.
- Evitar que el listener `SIGNED_IN` vuelva a cachear sesión durante una limpieza.

5. Endurecer actualización PWA
- Reemplazar el flujo manual actual por un wrapper más seguro: no registrar service worker en preview/dev, y en producción usar actualización automática sin dejar HTML viejo.
- Mantener `/sw.js` como ruta, pero reducir la posibilidad de que sirva una app vieja antes del chequeo de versión.
- `?resetApp=1` seguirá siendo borrado total; además agregaremos `?unlinkUser=1` como herramienta quirúrgica para desligar navegador/usuario sin borrar todo.

Resultado esperado:

- Al publicar una nueva versión, Chrome debe tomar el build nuevo aunque haya usuario logueado.
- Si tu navegador quedó enganchado a tu usuario, se podrá romper esa relación sin depender de limpiar Chrome manualmente.
- Cerrar sesión será definitivo: no se revivirá desde IndexedDB.
- El modo offline seguirá funcionando, pero ya no podrá secuestrar el arranque cuando hay una versión nueva.