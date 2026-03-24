
Objetivo: corregir de forma definitiva el comportamiento del PWA para que no “medio cargue”, no permita navegar mientras falta información crítica, y no falle la lógica de torneo/captura por estados de red mal detectados.

1. Causa raíz real
- El bloqueo actual vive solo en `Layout.tsx`, pero la información clave sigue cargándose después en cada página (`Index`, `DashboardStats`, `RegistrarCaptura`), así que el menú reaparece antes de que la app realmente esté lista.
- `useOffline()` inicia con `isOnline: true`, lo que dispara consultas “online” antes de confirmar conectividad real. En PWA móvil eso provoca estados falsos y datos incompletos.
- El `withTimeout(..., fallback)` actual permite que el bootstrap “termine” por timeout aunque la carga real siga colgada en segundo plano; por eso desaparece el bloqueo antes de tiempo.
- `Auth.tsx` y varias pantallas tienen su propia lógica de sesión/torneos, duplicando flujo y dejando huecos donde no aparece la leyenda de carga.
- `RegistrarCaptura.tsx` sigue dependiendo de consultas separadas para torneo/equipo en vez de usar una única fuente ya validada.

2. Solución definitiva
Voy a unificar el arranque de la app en un bootstrap global y mover la carga crítica fuera de las páginas.

Fase A — Bootstrap global real
- Crear un estado global de arranque desde `App.tsx` (provider o gate central).
- Ese bootstrap cargará:
  - conectividad real,
  - sesión/cache,
  - perfil,
  - roles,
  - inscripción del usuario,
  - torneo activo,
  - lista de torneos cacheada.
- La app solo pasará a “lista” cuando ese paquete mínimo esté resuelto por red o por caché.

Fase B — Bloqueo visual verdadero
- Reemplazar el bloqueo local de `Layout.tsx` por una pantalla de carga global `fixed inset-0 z-[muy alto]`.
- Mientras el bootstrap esté activo:
  - no se renderiza navegación útil, o queda totalmente cubierta,
  - no se puede abrir menú,
  - no se puede cambiar de ruta,
  - se muestra una leyenda muy visible con estado:
    - “Abriendo app…”
    - “Verificando sesión…”
    - “Cargando torneos…”
    - “Preparando datos offline…”
- Si entra a modo caché, mostrar explícitamente “Usando datos guardados localmente”.

Fase C — Corregir detección de red
- En `src/hooks/useOffline.ts`, cambiar `isOnline` a estado tri-state (`null | true | false`) o iniciar como “verificando”.
- Ninguna pantalla debe asumir online hasta que termine el ping real.
- Esto evita que `RegistrarCaptura` e `Index` disparen consultas online falsas al abrir el PWA.

Fase D — Quitar duplicación de cargas
- `Index.tsx`, `DashboardStats.tsx` y `RegistrarCaptura.tsx` dejarán de decidir por su cuenta cuál es el torneo activo en el arranque.
- Consumirán el torneo activo y banderas del bootstrap global.
- Si necesitan refresco, será secundario y no bloqueará la estructura principal.

Fase E — Fix de captura offline
- `RegistrarCaptura.tsx` usará el torneo activo ya resuelto por bootstrap.
- La verificación de equipo se hará con prioridad:
  1. datos ya cargados del bootstrap,
  2. caché local,
  3. consulta remota solo si la conectividad ya fue confirmada.
- El mensaje “no hay torneo activo” solo se mostrará cuando el bootstrap haya terminado y realmente no exista torneo en red ni en caché.
- Se elimina cualquier navegación prematura a inscripción por fallas de red.

Fase F — Ajuste del login PWA
- `Auth.tsx` debe respetar el bootstrap global.
- Mientras la app valida sesión restaurada, el formulario quedará deshabilitado o con leyenda clara, en lugar de quedar “atorado” sin feedback.
- También quitaré awaits peligrosos dentro de `onAuthStateChange` para que no bloquee eventos de autenticación.

3. Archivos a modificar
- `src/App.tsx` — montar el bootstrap global
- `src/components/Layout.tsx` — quitar bootstrap local y dejar solo UI/navegación
- `src/hooks/useOffline.ts` — conectividad real con estado inicial seguro
- `src/pages/Auth.tsx` — respetar estado global de arranque/autenticación
- `src/pages/Index.tsx` — consumir torneo/estado ya cargado
- `src/components/DashboardStats.tsx` — dejar de depender del primer fetch libre
- `src/pages/RegistrarCaptura.tsx` — usar torneo/equipo ya resueltos y corregir el flujo offline
- Probablemente agregaré un archivo nuevo para el estado compartido, por ejemplo `src/context/AppBootstrapContext.tsx`

4. Resultado esperado
- En PWA móvil sí aparecerá una leyenda visible de carga.
- El usuario no podrá abrir menú ni navegar mientras falten datos críticos.
- La app no quedará “a medias”: o entra lista con datos, o entra con caché claramente indicado.
- El login no se quedará colgado sin feedback.
- La captura offline dejará de fallar por “no hay torneo activo” cuando sí exista torneo cacheado o inscripción válida.

5. Detalle técnico importante
- No voy a “parchar” más timeouts aislados sobre páginas sueltas.
- La corrección definitiva es centralizar el arranque y convertir el bootstrap en la única fuente de verdad para sesión + torneo + permisos + modo offline.
- No requiere cambios de base de datos; es un problema de arquitectura de carga y estados en frontend.
