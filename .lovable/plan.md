# Indicador: usuarios con fallas vs. usuarios sin fallas

## Qué mediría

De todos los usuarios que usaron la app en el periodo elegido, cuántos tuvieron al menos una falla y cuántos ninguna.

- **Usuarios sin fallas** = usuarios activos que no registraron ningún error (indicador principal, meta alta, semáforo verde/amarillo/rojo).
- **Usuarios con fallas** = el resto, con lista desplegable: nombre, correo, teléfono, equipo, cuántas fallas, la última pantalla y el último mensaje.

"Usuario activo" = tuvo al menos un evento en el periodo (abrir la app o iniciar sesión). "Falla" = evento de nivel error o warn.

## Lo que hoy dice la base (dato real)

El registro de eventos empezó el 21 de septiembre, después del torneo. Hoy hay:

- 146 eventos, de 8 usuarios distintos.
- 7 fallas en total: 4 promesas no manejadas (1 usuario identificado), 2 pantallas rotas (sin usuario, ocurrieron antes de iniciar sesión) y 1 pérdida de conexión.
- Para comparar: 242 personas con cuenta y 155 pescadores ligados a un usuario.

Es decir: el indicador **se puede construir tal cual**, pero hoy hablaría de 8 usuarios, no del torneo. Sería útil de aquí en adelante (próximos torneos y pruebas), no para explicar lo que pasó en el torneo pasado.

## Recomendación

Vale la pena construirlo, con dos precauciones:

1. Mostrar siempre la base ("8 de 8 usuarios activos en el periodo"), para que nadie lo lea como si fuera todo el padrón.
2. Marcar el indicador como "sin datos suficientes" cuando haya menos de 10 usuarios activos en el periodo, en gris, sin semáforo.

Alternativa si prefieres esperar: dejarlo pendiente hasta el siguiente torneo, cuando el registro ya cubra a todos los equipos.

## Detalles técnicos

- Ampliar `get_app_kpis(_desde, _torneo_id)` con un quinto bloque jsonb (para no rebasar el límite de argumentos): `usuarios_activos`, `usuarios_con_falla`, `usuarios_sin_falla`, `pct_usuarios_sin_falla` y `usuarios_con_falla_detalle` (arreglo con user_id, nombre, email, teléfono, equipo, número de fallas, última pantalla, último mensaje y fecha de la última falla).
- Activos: `count(distinct user_id)` sobre `app_eventos` en el periodo, excluyendo nulos. Fallas: `nivel in ('error','warn')`. Los eventos sin `user_id` se cuentan aparte como "fallas sin usuario identificado" y no entran al porcentaje.
- Datos de contacto vía `profiles` y `participantes`/`equipos`, igual que la lista de versiones desactualizadas.
- En `AppMonitorPanel.tsx`, dentro del bloque de desempeño técnico: una `MetaCard` "Usuarios sin fallas" con meta 95%, semáforo de tres colores, ficha explicativa y botón para ver/copiar la lista de usuarios con fallas.
