# Destrabar a Mantarraya y quitar el callejón sin salida

## Qué está pasando (verificado en los datos)

- Hay **dos equipos Mantarraya** en el Torneo MDG Marlín Azul:
  - El del 24 de agosto, con pago confirmado de $17,500, a nombre de Jose Luis Durante Sedas (4 integrantes).
  - El de hoy, 16 de septiembre 22:37, creado desde la cuenta de JOSE DURANTE (josedurante@yahoo.com), con comprobante en PDF por $60,000 (inscripción $20,000 + Mini $10,000 + Especies Varias $10,000 + Catch & Release $20,000) que sigue **en revisión**.
- La app deja registrar capturas solo cuando la inscripción está **pagada**. Como la de hoy está en revisión, al entrar a "Registrar Captura" los manda a la pantalla de inscripción, y ahí aparece "Ya tienes un equipo registrado". De ahí no hay salida: ese es el bloqueo que reportan.

## 1. Destrabar a Mantarraya (datos)

- Unificar en un solo equipo Mantarraya para el torneo: conservar el equipo original (el que ya tiene el pago de agosto y a sus 4 integrantes), ligar a la cuenta de josedurante@yahoo.com como integrante de ese equipo y pasar las tres pollas pagadas hoy a la inscripción de ese equipo.
- Dejar la inscripción duplicada de hoy como cancelada, conservando el comprobante para que Finanzas lo pueda consultar.
- Registrar el pago de hoy en Finanzas como corresponde: las tres pollas quedan activas y se deja anotado que la parte de inscripción ($20,000) se cobró dos veces, para que Finanzas decida si se aplica a otro concepto o se devuelve. No se toca ningún cobro de Stripe.
- Resultado: Mantarraya aparece una sola vez, con sus pollas, y todos sus integrantes pueden registrar capturas.

## 2. Quitar el callejón sin salida (app)

- Cuando el equipo tiene el pago **en revisión**, "Registrar Captura" ya no rebota a la pantalla de inscripción: muestra un aviso claro ("tu pago está en revisión, en cuanto se valide podrás registrar capturas") con botones a Mi Equipo e Inicio.
- La pantalla "Ya tienes un equipo registrado" muestra el estado real del pago (pagado / en revisión / pendiente) y accesos a Mi Equipo, Leaderboard e Inicio, para que nadie quede atrapado.

## 3. Evitar que se repita

- Al inscribir, si ya existe un equipo con el mismo nombre, embarcación o número de permiso inscrito en el torneo vigente, se avisa antes de crear uno nuevo y se ofrece pedir acceso al equipo existente en lugar de duplicarlo.

## Validación

- Entrar con la cuenta de Mantarraya y comprobar que puede abrir "Registrar Captura" sin rebotes.
- Confirmar en el leaderboard y en pollas que Mantarraya aparece una sola vez, con sus tres pollas.
- Verificar con una cuenta cuyo pago siga en revisión que ve el aviso en vez de la pantalla trabada.

## Detalle técnico

- `src/pages/RegistrarCaptura.tsx`: distinguir "sin inscripción" de "inscripción EN_REVISION / PENDIENTE_PAGO" y renderizar un estado informativo en vez de `navigate("/inscripcion")`.
- `src/pages/Inscripcion.tsx`: en el bloque `existingInscripcion`, mostrar `estado_pago` y añadir salidas (Mi Equipo, Leaderboard, Inicio).
- Datos: mover el `participante` de josedurante al equipo `dccfc8fa-…`, reapuntar las filas de `inscripcion_pollas` de la inscripción `55658416-…` a la inscripción `7deb4d60-…`, marcar la inscripción duplicada como `RECHAZADO` con motivo, y registrar/ajustar el `ingreso` de pollas con referencia al comprobante. Sin cambios de esquema.
- Chequeo de duplicados en el envío de inscripción mediante consulta previa por nombre/embarcación/permiso en el torneo vigente.
