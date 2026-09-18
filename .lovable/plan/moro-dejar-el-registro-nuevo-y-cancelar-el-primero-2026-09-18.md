# Moro: dejar el registro nuevo y cancelar el primero

El equipo Moro quedó inscrito dos veces y ambos pagos aparecen como cobrados ($120,000 cada uno), cuando el pago real fue uno solo. Se deja el registro nuevo (el de hoy 22:44, con Camilo Kuri, Jose Luis Kuri y Oscar Lozano) y se cancela el primero.

## Qué se va a hacer

1. **Dejar activo el registro nuevo**
   - Equipo nuevo con Camilo Kuri como responsable, la cuenta `jlkuri@hubtam.com.mx` ya está ligada a ese equipo.
   - Su inscripción queda pagada por $120,000 con sus cinco pollas activas (Mini, Media, Mamastrosa, Especies Varias y Catch & Release).
   - Los tres integrantes quedan marcados como pagados (hoy dos siguen en "en revisión").

2. **Cancelar el registro anterior**
   - La inscripción del primer Moro (02:13) pasa a rechazada con el motivo "Duplicado consolidado en el registro nuevo de Moro (18-sep-2026)".
   - Sus cinco pollas se cancelan para que no aparezcan dos veces en los rankings de pollas.
   - El equipo anterior queda inactivo, para que solo exista un Moro en leaderboard y pollas.

3. **Dejar Finanzas con un solo pago**
   - Se retira el ingreso duplicado del registro anterior, de modo que Moro sume $120,000 y no $240,000.
   - Se conserva el ingreso ligado a la inscripción que se queda.

4. **Comprobación final**
   - Confirmar que Moro aparece una sola vez en el listado de equipos inscritos y en cada polla.
   - Confirmar que al entrar con `jlkuri@hubtam.com.mx` se ve el equipo con su inscripción pagada.

## Detalles técnicos

- Se conserva: equipo `91d3c074-932b-4798-b912-5dffaca29a4c`, inscripción `0d19581f-54e9-4125-94ab-c55abe100803`, ingreso `c31ba26c-7da1-4400-80cf-7837e05208f8`.
- Se cancela: equipo `ea024fec-889e-44c9-bcfb-52fdfe7adc5e` (`estado='INACTIVO'`), inscripción `8a31f084-dd46-4f24-9b03-140f982c74d1` (`estado_pago='RECHAZADO'` + `motivo_rechazo`), sus 5 filas de `inscripcion_pollas` a `rechazada`, y se elimina el ingreso `17b73fd0-0fcd-47b8-87bd-806abddde8c8`.
- `participantes` del equipo que se queda pasan a `estado_pago='PAGADO'`.
- No se toca Stripe ni ningún otro equipo; sin cambios de esquema ni de código.
