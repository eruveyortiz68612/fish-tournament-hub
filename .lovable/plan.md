

## Respuesta y plan: caso Mía Uribesalgo Capellini

### Estado actual confirmado en BD

- **Equipo**: Mía Uribesalgo Capellini (Torneo MDG Jr 2026)
- **Capitán**: José Gabriel Uribesalgo · `gabrieluribesalgo@gmail.com`
- **Inscripción**: `2a8c8a03-9774-4725-9cf9-7b8bfa900325`
- **Estado**: `PENDIENTE_PAGO`, método `stripe`, total $1,308.11
- **Creada**: 13 abr 2026
- **Cierre de inscripciones del torneo**: 25 abr 2026 06:00 UTC (todavía hay tiempo)
- **No hay Payment Intent en Stripe** asociado a esta inscripción (verificado con búsqueda en logs y referencia NULL).

### Respuesta a tu pregunta

**Sí, hay que dejar vivo el registro.** El flujo actual ya soporta exactamente lo que describes:

1. El equipo está creado y la inscripción registrada como `PENDIENTE_PAGO`.
2. Cuando José Gabriel (o cualquier participante registrado del equipo) inicie sesión, en `/mi-equipo` o `/inscripcion-pendiente` verá un botón **"Pagar ahora"** que abre Stripe Checkout reusando la misma inscripción.
3. Al completar el pago, el webhook `stripe-webhook` (ahora sí está activo) cambia `estado_pago → PAGADO`, vincula el `payment_intent` y registra el ingreso automáticamente.
4. Si por alguna razón el webhook fallara, tienes el botón **"Reconciliar Stripe"** en Admin que rescata cualquier pago huérfano.

### Acción recomendada (sin cambios de código)

**No reembolsar, no eliminar, no rechazar.** Solo notificar al capitán por WhatsApp/email con el link para completar pago antes del 25 abr.

### Verificación que voy a hacer al pasar a default mode

Quiero confirmar 3 cosas en código antes de cerrar esto, por si hay algo que ajustar:

1. **`InscripcionPendiente.tsx` / `MiEquipo.tsx`** — confirmar que el botón "Pagar ahora" para inscripciones Stripe pendientes funciona y reusa la misma `inscripcion_id` (no crea una nueva, lo que generaría duplicado como pasó con Nicolás).
2. **`create-checkout/index.ts`** — confirmar que detecta inscripciones existentes en `PENDIENTE_PAGO` del mismo equipo+torneo y reusa en vez de crear nueva.
3. **Email/WhatsApp recordatorio** — verificar si existe función para reenviar el link de pago al capitán; si no, exponer botón en Admin "Reenviar link de pago" sobre inscripciones `PENDIENTE_PAGO` Stripe.

### Mejora propuesta (opcional, pequeña)

Agregar en el panel admin de `/equipos`, sobre cada inscripción `PENDIENTE_PAGO` con `metodo_pago = 'stripe'`:
- Botón **"Reenviar link de pago"** → genera un nuevo Stripe Checkout sobre la misma `inscripcion_id` y manda email + WhatsApp al capitán con el link.
- Mostrar **"Cierre en X días"** como alerta si faltan ≤3 días para el cierre del torneo y sigue sin pagar.

Esto cierra el loop sin que el equipo tenga que adivinar dónde retomar el pago.

### Archivos a tocar (si apruebas la mejora opcional)

- `src/pages/Equipos.tsx` — botón "Reenviar link de pago" en menú admin sobre Stripe pendientes.
- `supabase/functions/create-checkout/index.ts` — aceptar param `inscripcion_id` para reusar en vez de crear nueva (verificar si ya lo hace).
- Reusar `enviar-confirmacion-inscripcion` o crear `enviar-link-pago` para email + WhatsApp con el link.

### Lo que NO se va a hacer

- No se reembolsa nada (no hay nada que reembolsar — no hubo cobro).
- No se elimina el equipo ni la inscripción.
- No se cambia el estado manualmente.

