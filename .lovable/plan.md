

## Diagnóstico: ¿por qué hay pagos de Stripe en estado pendiente?

### Datos reales en BD

Solo **1** inscripción está en `EN_REVISION` y es de **transferencia bancaria** (Julián), lo cual es correcto: las transferencias requieren validación manual del comprobante.

Lo que el usuario probablemente está viendo en `/equipos` como "en revisión" son **2 inscripciones de Stripe en estado `PENDIENTE_PAGO`**:
- Mía Uribesalgo Capellini (13 abr)
- Nicolás Pérez Zepeda (11 abr)

### Causa raíz

**No existe webhook de Stripe**. La confirmación del pago depende exclusivamente de que el usuario regrese al navegador a `/inscripcion/success`, momento en el que se ejecuta `verificar-pago` y se marca como `PAGADO`.

Si el usuario:
- Cierra la pestaña de Stripe Checkout antes de regresar
- Pierde conexión durante el redirect
- Cancela en Stripe pero el cargo sí se procesó (raro pero posible)

…la inscripción se queda eternamente en `PENDIENTE_PAGO` aunque Stripe haya cobrado. **No es producto del bug de recursión** que arreglamos antes; es una limitación de diseño previa.

### Plan de solución

**1. Reconciliación retroactiva (datos actuales)**
Crear edge function `stripe-reconciliar-pendientes` (admin-only) que:
- Busca todas las inscripciones `metodo_pago = 'stripe'` y `estado_pago = 'PENDIENTE_PAGO'`.
- Por cada una, busca en Stripe la última Checkout Session del cliente (por email) creada en torno a `created_at`.
- Si encuentra una `paid` con metadata `inscripcion_id` igual, la marca como `PAGADO` (mismo flujo que `verificar-pago`: actualiza inscripción, registra ingreso con upsert).
- Devuelve resumen `{reconciliadas, no_encontradas, errores}`.

Disparar manualmente desde el panel de Admin con un botón **"Reconciliar pagos Stripe pendientes"**.

**2. Webhook de Stripe (prevención futura)** — nueva edge function `stripe-webhook`:
- `verify_jwt = false` en `supabase/config.toml`.
- Verifica firma con `STRIPE_WEBHOOK_SECRET` (nuevo secret a configurar).
- Escucha `checkout.session.completed` → marca inscripción como `PAGADO` y registra ingreso, idempotente con upsert por `referencia` (payment_intent).
- Esto garantiza que aunque el usuario cierre el navegador, el pago se confirme.

**3. UI: distinguir estados claramente** en `/equipos` y dashboards:
- `PENDIENTE_PAGO` (Stripe sin confirmar) vs `EN_REVISION` (transferencia esperando validación) hoy se ven igual al usuario. Etiquetar `PENDIENTE_PAGO` como "Pago Stripe sin confirmar" con un botón "Reanudar pago" para el equipo, o "Verificar en Stripe" para staff.

### Detalles técnicos

- **Reconciliación por email**: `stripe.checkout.sessions.list({ limit: 100, expand: ['data.payment_intent'] })` filtrado por `customer_email` o `metadata.inscripcion_id` (mejor opción ya que `create-checkout` lo guarda en metadata).
- **Webhook**: para verificar firma en Deno usar `stripe.webhooks.constructEventAsync` (compatible con Deno runtime, no la versión sync que requiere Node crypto).
- **Idempotencia**: `inscripciones.referencia` ya guarda `payment_intent_id`; aplicar `update ... where id = X and estado_pago != 'PAGADO'` para no sobreescribir, y reusar el `upsert(referencia, tipo)` de `ingresos`.
- **Secret nuevo**: `STRIPE_WEBHOOK_SECRET` (lo da Stripe al crear el endpoint en el dashboard).

### Resultado esperado

- Las 2 inscripciones de Mía y Nicolás se reconciliarán automáticamente si Stripe efectivamente cobró (o quedarán claramente identificadas como "no pagadas en Stripe" si el usuario abandonó el checkout).
- A futuro, ningún pago de Stripe quedará "colgado" aunque el usuario cierre el navegador.

