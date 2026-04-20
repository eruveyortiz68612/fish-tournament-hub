

## Análisis: por qué Alfonso hizo clic 4 veces en "Pagar con Stripe"

### Timeline reconstruido (datos de BD)

```
00:02:06.56 → click 1 → participantes insertados (2 filas)
00:02:20    → click 2 → reusable equipo, participantes ya existían (gracias al fix), pero se reintentó crear inscripción
00:02:24    → click 3 → idem
00:02:38    → click 4 → idem
00:02:06.88 → inscripción finalmente creada (4a51...)
00:04:50    → webhook Stripe confirma PAGADO (pi_3TO5KSRtPVjPGUwK0n1oTZHH)
00:05:04    → usuario descarga recibo ✅
```

Pasaron **2:44 minutos** entre el primer click y el pago confirmado. El usuario clicó 4 veces en 32 segundos antes de que se abriera Stripe.

### Causas concurrentes (ordenadas por impacto)

**1. El popup de Stripe tarda 2-5 segundos en abrir y el botón no comunica progreso claro**

Línea 525: `window.open(checkoutData.url, '_blank')`. Mientras tanto:
- `setLoading(true)` muestra "Procesando..." en el botón.
- Pero el flow hace **6 operaciones secuenciales antes de abrir el popup**: upload permiso → upload comprobante → query participantes → upsert equipo → insert inscripción → query participantes existentes → insert participantes → insert pollas → invoke `create-checkout` → `stripe.customers.list` + `stripe.checkout.sessions.create` (red doble a Stripe).

En conexiones lentas/móvil esto fácilmente toma **5-10 segundos**. El usuario ve "Procesando..." un rato largo y asume que se trabó.

**2. El popup se bloquea silenciosamente en algunos navegadores**

`window.open(...)` desde un callback **async después de await** es tratado por Chrome/Safari como "no iniciado por gesto del usuario" → bloqueo de popup sin avisar visualmente. El código sí valida `if (!paymentWindow) throw` (línea 527-529), pero solo para `null`. En iOS Safari devuelve un objeto truthy aunque no abra nada visible.

**3. No hay feedback visual fuerte mientras se prepara el checkout**

El botón "Procesando..." es discreto. No hay overlay, no hay toast progresivo ("Subiendo permiso", "Creando inscripción", "Generando link de pago"). El usuario cree que el clic no se registró y vuelve a clicar.

**4. `submittingRef` se libera demasiado pronto (línea 533) tras éxito**

Una vez abierto el popup, `submittingRef.current = false` y `setLoading(false)`. Si el usuario vuelve a clicar el botón (porque el popup se quedó atrás de la ventana, o lo cerró sin querer), se vuelve a ejecutar TODO el flow desde cero, generando otra checkout session. Ese es el caso de los clicks 2, 3 y 4 — la inscripción ya existía pero el equipo se reusaba.

**5. No hay redirección al éxito del lado del padre**

Se abre Stripe en pestaña nueva pero la pestaña original se queda en `/inscripcion` sin cambiar de estado. Lo natural es que el usuario clique de nuevo "porque sigo en la misma pantalla".

### Cambios propuestos

**A) `src/pages/Inscripcion.tsx`** — feedback robusto y bloqueo persistente

1. **Overlay de pantalla completa** mientras se prepara el pago (no solo el botón). Mensaje secuencial: "Creando inscripción…" → "Generando link de pago…" → "Abriendo Stripe…".
2. **NO liberar `submittingRef` después de abrir Stripe**. Mantenerlo bloqueado hasta que (a) el usuario navegue fuera, o (b) `paymentWindow.closed === true` detectado por polling cada 1s. Si la pestaña se cierra sin pagar, navegar a `/inscripcion-pendiente` con botón "Reintentar pago" que reusa la inscripción existente.
3. **Detectar popup bloqueado real** comprobando `paymentWindow?.closed` 500ms después de abrir, y si lo está, mostrar un botón "Abrir página de pago" que use `window.location.href = checkoutData.url` como fallback (gesto del usuario).
4. **Tras abrir Stripe exitosamente, redirigir la pestaña original** a `/inscripcion-pendiente?inscripcion_id=…` para que el usuario vea claramente que ya pasó al siguiente estado y no re-clique.

**B) `supabase/functions/create-checkout/index.ts`** — idempotencia de Stripe

1. Antes de crear nueva session, **buscar checkout sessions abiertas existentes** para esa `inscripcion_id` en metadata (`stripe.checkout.sessions.list`). Si hay una válida no expirada, devolver su URL en vez de crear otra. Evita generar 4 sessions Stripe distintas para la misma inscripción (que es lo que pasó aquí — solo una se pagó, las otras quedaron como abandonadas).
2. Guardar la `session.id` y `payment_intent` en `inscripciones.referencia` apenas se cree, para que el reintento la pueda recuperar.

**C) Optimizar el orden** — preparar Stripe en paralelo con BD

Las uploads de permiso/comprobante y las inserts de BD pueden hacerse en `Promise.all` parcial donde sea seguro. Reduce el tiempo de espera percibido.

### Lo que NO se va a hacer

- No cambiar el flujo `equipo → inscripción → participantes` (ya está correcto tras el último fix).
- No mover el pago a redirect en la misma pestaña por default — el popup nuevo es la UX preferida; solo fallback si bloqueado.
- No agregar reintentos automáticos del lado servidor — la idempotencia de Stripe sessions es suficiente.

### Archivos a tocar

- `src/pages/Inscripcion.tsx` — overlay, bloqueo persistente, polling de popup, redirect post-open, fallback de popup bloqueado.
- `supabase/functions/create-checkout/index.ts` — buscar session existente por metadata.inscripcion_id antes de crear nueva.

### Resultado esperado

- Usuario clica 1 vez → ve overlay con progreso → Stripe abre → pestaña original navega a "Inscripción Pendiente" con botón "Volver a abrir pago".
- Si vuelve a clicar antes de que Stripe abra: nada pasa, el ref sigue bloqueado.
- Si el popup fue bloqueado: aparece botón obvio "Abrir página de pago" que sí funciona (gesto directo).
- Stripe NO recibe 4 sessions duplicadas, solo 1 reusada.

