

## Diagnóstico: Finanzas no ve las inscripciones recientes

### Lo que encontré en la base de datos
- **Mariano Hernández Villarreal** y **Maria Paula Gamboa Toledo** sí están registrados en `inscripciones` como `PAGADO` y tienen su fila correspondiente en `ingresos` (visible en tu screenshot del lado derecho).
- Los **8 ingresos del 19-20/abril** existen, todos en el torneo activo "Torneo MDG Jr 2026".
- El **RLS de `ingresos` permite ver TODO** a cualquier rol `FINANZAS` o `ADMIN` (`Finanzas can manage ingresos` con `ALL`).
- Los usuarios con rol `FINANZAS` son: `finanzas@prueba.com` y `mloissell@intra.mx` (Magda).

### Conclusión
No es un problema de permisos ni de datos. El usuario de Finanzas está viendo una **versión cacheada** de la página. Su navegador/PWA tiene datos viejos guardados (la captura muestra que su última inscripción visible es del 20/4 "Máximo barradas barragan", justo antes de Mariano y Maria Paula que se registraron después).

Esto es típico cuando:
1. La app PWA quedó con service worker viejo y no refresca al volver.
2. La página se cargó antes de que entraran las inscripciones nuevas y nunca se recargó.
3. No hay realtime ni auto-refresh en `Finanzas.tsx` — los datos se cargan **una sola vez** al montar el componente o al cambiar el filtro de torneo.

### Plan de solución (2 partes)

**Parte A — Acción inmediata para el usuario (sin código)**
Pedirle a Magda/usuario de Finanzas:
1. Cerrar sesión y volver a entrar, **o**
2. Recargar con `Ctrl+Shift+R` (hard refresh), **o**
3. Si usa la app instalada (PWA), cerrarla y volver a abrirla.

Tras eso debería ver Mariano y Maria Paula.

**Parte B — Arreglo permanente en el código**
Para evitar que vuelva a pasar, en `src/pages/Finanzas.tsx`:

1. **Agregar botón "Refrescar"** visible en el header de "Historial de Ingresos" que dispare `fetchData()` manualmente. Solución de un click para el usuario.

2. **Auto-refresh al volver a la pestaña**: agregar listener `visibilitychange` que llame `fetchData()` cuando la pestaña recupera foco después de >30s de inactividad.

3. **Realtime opcional sobre `ingresos`**: suscribirse a `postgres_changes` en la tabla `ingresos` filtrado por `torneo_id` activo. Cuando entra un INSERT, refrescar la lista. Requiere habilitar realtime con:
   ```sql
   ALTER PUBLICATION supabase_realtime ADD TABLE public.ingresos;
   ALTER PUBLICATION supabase_realtime ADD TABLE public.inscripciones;
   ```

4. **Indicador "Última actualización: hace X min"** junto al botón de refrescar, para que el usuario sepa qué tan vieja es la vista.

### Lo que NO se toca
- RLS, datos existentes, edge functions, Stripe.
- Lógica de cálculo de totales.

### Riesgo
Realtime sobre `ingresos` añade una conexión websocket por usuario de Finanzas. Es marginal (2-3 usuarios), sin impacto real.

