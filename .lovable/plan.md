# Guardar el equipo del usuario en el teléfono al entrar a la app

Hoy el equipo solo se guarda en el teléfono (caché offline) cuando el usuario abre la pantalla "Registrar captura" estando en línea. Si entra al mar y abre esa pantalla por primera vez sin señal, la app no puede verificar su equipo y le dice que no está inscrito — como le pasó a La Chilasca.

## Cambio

Al iniciar la app con sesión iniciada y en línea (en el arranque, donde ya se carga el torneo vigente), buscar el equipo del usuario con inscripción pagada y guardarlo en el caché del teléfono, igual que hace RegistrarCaptura. Así, aunque nunca abran la pantalla de captura en tierra, al estar en el mar sin señal la app ya sabe cuál es su equipo y les deja registrar capturas offline.

## Detalles técnicos

- En `src/context/AppBootstrapContext.tsx` (o donde se resuelve `torneoActivo` con sesión): tras tener `user` + `torneoActivo`, hacer la misma consulta de `participantes → equipos.inscripciones` que `fetchUserEquipo` y llamar `cacheUserEquipo(user.id, equipoId)` al encontrar inscripción PAGADO en el torneo vigente.
- Reutilizar la lógica en un helper compartido (p. ej. mover el lookup a `src/lib/offlineDB.ts` o un nuevo `src/lib/userEquipo.ts`) para no duplicar la consulta entre bootstrap y RegistrarCaptura.
- Sin cambios en RegistrarCaptura (sigue usando el caché), ni en RLS, ni en base de datos.
- Comportamiento offline idéntico al actual una vez cacheado: captura en cola, envío al recuperar señal.

## Verificación

- Typecheck `npx tsgo --noEmit -p tsconfig.app.json`.
- Revisar build OK en /tmp/observability/build-errors.log.
