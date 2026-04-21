

# Auto-actualización inteligente con banner de respaldo

## Qué cambia

Mantenemos el banner aprobado, pero agregamos auto-recarga automática **solo cuando es seguro hacerlo** — para que la mayoría de usuarios se actualicen sin tocar nada, sin perder datos en flujos críticos.

## Reglas de auto-recarga

Cuando llega una versión nueva, el sistema espera y aplica auto-recarga si se cumplen TODAS estas condiciones:

1. **Ruta segura**: el usuario NO está en una de estas rutas críticas:
   - `/inscripcion` (llenando formulario largo)
   - `/registrar-captura` (subiendo fotos de captura)
   - `/mi-equipo` cuando hay un modal abierto
   - Cualquier ruta con `?session_id=` o `?checkout=` (flujos Stripe)

2. **Pestaña inactiva**: la pestaña perdió foco (`document.visibilityState === 'hidden'`) o lleva más de 30 segundos sin interacción de teclado/mouse.

3. **Sin cambios sin guardar**: no hay un `beforeunload` listener activo (ya lo usa el navegador para detectar formularios con cambios).

Si se cumplen las 3 → recarga sola, silenciosa, sin que el usuario lo note (porque no estaba mirando o estaba en una ruta neutra como dashboard, leaderboard, etc).

Si NO se cumplen → sigue mostrando el banner que ya tenemos, el usuario decide cuándo actualizar.

## Implementación

### 1. Nuevo helper `src/lib/safeAutoUpdate.ts`

Función `shouldAutoReload(): boolean` que evalúa las 3 reglas. Lista de rutas críticas configurable en una constante `CRITICAL_ROUTES`.

### 2. Nuevo hook en `src/components/UpdateAvailableBanner.tsx`

Cuando se recibe el evento `pwa-update-available`:
- Muestra el banner inmediatamente (comportamiento actual).
- **En paralelo**, arranca un loop que cada 10 segundos llama `shouldAutoReload()`.
- Si en algún momento devuelve `true` → dispara automáticamente el `SKIP_WAITING` (mismo flujo que el botón).
- Tracking de actividad: listeners globales `mousemove`, `keydown`, `touchstart`, `visibilitychange` para reiniciar el contador de inactividad.

### 3. Sin cambios en

- `vite.config.ts`, `src/main.tsx`, `src/lib/appVersion.ts`, las páginas con `isStaleVersionError` — todo eso queda igual.

## Resultado esperado por flujo

| Usuario está en... | Qué pasa cuando hay versión nueva |
|---|---|
| Dashboard, leaderboard, ayuda (rutas neutras) e inactivo 30s | **Auto-recarga silenciosa** ✅ |
| Llenando inscripción | Solo banner, espera a que termine |
| Pagando con Stripe | Solo banner, nunca recarga |
| Pestaña en background | Auto-recarga al instante (no la está viendo) |
| Activamente tecleando | Espera 30s de pausa, luego recarga si la ruta es segura |

## Orden

1. Crear `src/lib/safeAutoUpdate.ts` con `shouldAutoReload()` y lista de rutas críticas.
2. Modificar `src/components/UpdateAvailableBanner.tsx`: añadir loop de evaluación + listeners de actividad.
3. Verificar manualmente: publicar, dejar la pestaña en `/` inactiva → debe recargar sola en menos de 1 min. Repetir en `/inscripcion` con formulario abierto → debe quedarse el banner sin recargar.

