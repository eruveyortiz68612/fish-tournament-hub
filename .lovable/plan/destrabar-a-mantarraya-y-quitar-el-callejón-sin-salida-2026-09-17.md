# Destrabar a Mantarraya y quitar el callejón sin salida

## Qué está pasando (verificado en los datos)

- Hay **dos equipos Mantarraya** en el Torneo MDG Marlín Azul:
  - Uno del 24 de agosto, con inscripción marcada como pagada por $17,500.
  - El de hoy, 16 de septiembre 22:37, creado desde la cuenta de JOSE DURANTE (josedurante@yahoo.com), con comprobante por $60,000 (inscripción $20,000 + Mini $10,000 + Especies Varias $10,000 + Catch & Release $20,000) que sigue **en revisión**.
- La app deja registrar capturas solo cuando la inscripción está **pagada**. Como la de hoy está en revisión, al entrar a "Registrar Captura" los manda a la pantalla de inscripción, y ahí aparece "Ya tienes un equipo registrado". De ahí no hay salida: ese es el bloqueo que reportan.

## 1. Consolidar todo en la cuenta de josedurante@yahoo.com

- El equipo activo de Mantarraya en el torneo será el creado hoy desde esa cuenta, con su inscripción y sus tres pollas (Mini, Especies Varias y Catch & Release).
- Dejar esa inscripción como **pagada** (solo se hizo un pago real) y sus tres pollas como **activas**, conservando el comprobante.
- Pasar a los integrantes del equipo anterior que falten al equipo consolidado, para que Mantarraya quede completo en un solo registro.
- Cancelar el registro duplicado de agosto (inscripción y equipo) para que Mantarraya no aparezca dos veces en leaderboard ni en pollas, dejando anotado el motivo.
- Dejar el ingreso registrado en Finanzas por el pago real: inscripción y las tres pollas, sin duplicar montos y sin tocar nada de Stripe.

## 2. Quitar el callejón sin salida (app)

- Cuando el equipo tiene el pago **en revisión**, "Registrar Captura" ya no rebota a la pantalla de inscripción: muestra un aviso claro ("tu pago está en revisión, en cuanto se valide podrás registrar capturas") con botones a Mi Equipo e Inicio.
- La pantalla "Ya tienes un equipo registrado" muestra el estado real del pago (pagado / en revisión / pendiente) y accesos a Mi Equipo, Leaderboard e Inicio, para que nadie quede atrapado.

## 3. Evitar que se repita

- Al inscribir, si ya existe un equipo con el mismo nombre, embarcación o número de permiso inscrito en el torneo vigente, se avisa antes de crear uno nuevo y se ofrece pedir acceso al equipo existente en lugar de duplicarlo.

## Validación

- Entrar con la cuenta de josedurante@yahoo.com y comprobar que puede abrir "Registrar Captura" sin rebotes.
- Confirmar en el leaderboard y en pollas que Mantarraya aparece una sola vez, con sus tres pollas.
- Verificar con otra cuenta cuyo pago siga en revisión que ve el aviso en vez de la pantalla trabada.

## Detalle técnico

- Datos: inscripción `55658416-…` (equipo `d622c28f-…`) pasa a `PAGADO` y sus `inscripcion_pollas` a `activa`; los participantes faltantes del equipo `dccfc8fa-…` se mueven al equipo consolidado; la inscripción `7deb4d60-…` se marca `RECHAZADO` con motivo "duplicado consolidado"; se registra/ajusta el `ingreso` correspondiente al comprobante. Sin cambios de esquema.
- `src/pages/RegistrarCaptura.tsx`: distinguir "sin inscripción" de "inscripción EN_REVISION / PENDIENTE_PAGO" y renderizar un estado informativo en vez de `navigate("/inscripcion")`.
- `src/pages/Inscripcion.tsx`: en el bloque `existingInscripcion`, mostrar `estado_pago` y añadir salidas (Mi Equipo, Leaderboard, Inicio).
- Chequeo de duplicados en el envío de inscripción mediante consulta previa por nombre/embarcación/permiso en el torneo vigente.
