# Reconectar al equipo Moro con una sola cuenta

## Qué pasó

No se perdió la contraseña ni se desvinculó nada: se crearon tres cuentas distintas.

- `jlkuri63@gmail.com` (18 sep, 20:02) — es la única ligada al equipo Moro, por eso ahí sí se ve todo.
- `jlkuri@hubtam.com.mx` (20:30) — cuenta nueva, sin equipo: al entrar no ve nada.
- `ckuri@hubtam.com.mx` (22:24) — otra cuenta nueva, también vacía.

El equipo Moro y su inscripción están bien: inscripción **pagada** por transferencia ($120,000), con dos integrantes (Camilo Kuri y Jose Luis Kuri).

## Qué se va a hacer

1. Dejar el acceso al equipo Moro en **jlkuri@hubtam.com.mx**, como pediste.
2. Pasar el vínculo del integrante que hoy cuelga del gmail a esa cuenta, para que al entrar vea su equipo, su inscripción pagada y pueda registrar capturas.
3. Quitar el acceso al equipo desde `jlkuri63@gmail.com` y desde `ckuri@hubtam.com.mx`, para que no vuelva a haber confusión sobre con cuál entrar.
4. Entregarte una contraseña provisional de `jlkuri@hubtam.com.mx` para que la compartas y él la cambie al entrar.
5. Comprobar entrando con esa cuenta que sí aparece el equipo Moro con su inscripción pagada.

## Lo que no se toca

- No se modifica la inscripción, el pago ni las pollas del equipo.
- No se borra ninguna cuenta; las otras dos simplemente quedan sin el equipo.
- Ningún otro equipo del torneo se ve afectado.

## Detalle técnico

- `participantes`: reasignar `user_id` del responsable al usuario `6eaf6b27-bee7-4bf4-a987-5fd6a392fa62` (jlkuri@hubtam.com.mx) y limpiar el `user_id` del gmail (`643e1ff1-...`) en el equipo `ea024fec-889e-44c9-bcfb-52fdfe7adc5e`.
- Confirmar que ninguna fila de `participantes` de ese equipo apunta a `375e9b24-...` (ckuri).
- Reset de contraseña de la cuenta destino y verificación de sesión en la app.
