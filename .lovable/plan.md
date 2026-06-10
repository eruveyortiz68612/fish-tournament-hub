## Qué está pasando

El screenshot confirma algo importante: la URL sigue en `?resetApp=1` mientras la app ya renderizó y sigue mostrando el usuario. Con el código actual, eso no debería pasar: si `?resetApp=1` se ejecuta, la app no monta, limpia estado local y recarga sin el parámetro.

Eso indica que el navegador del usuario está cargando una versión que no está ejecutando el reset actual. Las causas más probables son:

1. **La versión publicada no tiene el código nuevo**: los cambios recientes están en el proyecto/preview, pero el usuario está entrando a `torneosmastersdelgolfo.lovable.app`, que puede seguir sirviendo el bundle publicado anterior.
2. **El reset vive dentro del bundle JS**: si el browser está enganchado a un JS viejo, el parámetro `?resetApp=1` no sirve porque depende precisamente de que cargue el JS nuevo.
3. **No parece ser un problema visual ni de la PWA actual funcionando**: el síntoma es que el código de arranque/reset no se está ejecutando en esa sesión publicada.

## Plan de corrección

1. **No tocar la PWA ni el Service Worker**
   - No cambiar `sw.js`, manifest, registro de service worker, modo offline ni flujo de instalación.

2. **Mover el reset crítico antes del bundle React**
   - Agregar un micro-script mínimo en `index.html` que solo detecte `?resetApp=1` o `?unlinkUser=1` antes de cargar `/src/main.tsx` / bundle.
   - Ese script limpiará `localStorage`, `sessionStorage`, tokens de sesión y caches básicos cuando se pida reset total.
   - Para `unlinkUser=1`, limpiará solo identidad/local session, sin borrar datos offline del torneo.
   - Después removerá el parámetro y recargará a `/`.

3. **Mantener el reset existente como respaldo**
   - Dejar `src/lib/appReset.ts` y `src/main.tsx` como están, para que el flujo actual siga funcionando cuando el bundle sí cargue correctamente.
   - El nuevo script solo actúa como “cortacircuito” temprano cuando el JS viejo impide que el reset de React corra.

4. **Verificación esperada**
   - Al abrir `/?resetApp=1`, la pantalla no debe renderizar la app con el usuario anterior.
   - La URL debe quedar sin `?resetApp=1`.
   - El usuario debe quedar fuera de sesión o, al menos, sin identidad local enganchada.
   - La PWA/offline debe quedar intacta porque no se cambia su implementación.

## Importante

Después de aplicar este cambio, hay que publicarlo para que exista en `torneosmastersdelgolfo.lovable.app`. Si solo queda en preview, el dominio publicado seguirá usando la versión anterior.