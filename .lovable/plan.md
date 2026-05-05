
## Diagnóstico de raíz

Los logs muestran `pis_indexed: 0` y `no_pi_found: 32`. La sincronización **sí se conecta a Stripe correctamente** (precarga 20 payouts), pero **nunca encuentra ninguna correspondencia** con los ingresos. Las causas reales son dos:

1. **`metadata.inscripcion_id` no existe en los PaymentIntents.** En `create-checkout/index.ts` el `metadata` se pone en la **Checkout Session**, no en el PaymentIntent. Para que viaje al PI hay que usar `payment_intent_data: { metadata: { inscripcion_id } }`. Por eso `with_inscripcion: 0`.

2. **La mayoría de los ingresos no son de Stripe.** De los 32 ingresos, ~30 tienen `metodo_pago: 'transferencia'` (SPEI manual, sin Stripe). Solo ~2 son `metodo_pago: 'stripe'`. La función intenta sincronizar todos por igual y los marca como "pending" aunque nunca pasaron por Stripe — eso es lo que confunde la UI.

3. La inscripción Stripe real (`2fdb7a63...`) ya tiene en `inscripciones.referencia` el `pi_3TPmH0RtPVjPGUwK0Ea2sOmq`. La función ignora ese dato y sólo busca por metadata.

## Plan

### 1. `create-checkout` (1 línea)
Propagar metadata al PaymentIntent para que futuros pagos queden mapeables:
```ts
payment_intent_data: { metadata: { inscripcion_id: inscripcionId, user_id: user.id } }
```

### 2. `stripe-payout-sync` (rewrite de la lógica de matching)
Cambiar la estrategia: en vez de pre-cargar 1000 PIs y buscar por metadata (que no existe en los pagos viejos), hacer:

- **Filtrar ingresos** sólo a los que vienen de Stripe: cruzar con `inscripciones` por `ingresos.referencia = inscripciones.id` y traer `metodo_pago` y `referencia` (que contiene el `pi_*`).
- Para ingresos `metodo_pago != 'stripe'` (transferencia/efectivo): **no tocarlos**, no marcarles `stripe_payout_status`, no marcarles "Sin verificar". Que la columna salga vacía o "N/A".
- Para ingresos Stripe: hacer `stripe.paymentIntents.retrieve(pi_id, { expand: ["latest_charge.balance_transaction"] })` directo. Esto siempre funciona porque ya tenemos el ID.
- Con el `balance_transaction.id`, mapear contra los payouts pre-cargados para llenar `stripe_payout_id`, `stripe_payout_status`, `stripe_payout_arrival_date`.
- Llenar `monto_bruto`, `stripe_fee`, `monto_neto`, `monto = neto`, `stripe_charge_id`, `stripe_balance_transaction_id`, `stripe_verified = true`.

### 3. UI `Finanzas.tsx`
Mostrar la columna **Verificación Stripe** y **Estado de payout** sólo para ingresos donde `stripe_payment_intent_id` no sea null. Para transferencias mostrar `—` o "Manual" en esas columnas, así el usuario distingue claramente cuáles cuentas deben rastrearse contra Stripe y cuáles no.

### 4. Migración de datos histórica
Para los ingresos viejos que ya están en la tabla con `monto_bruto = null`, el botón "Sincronizar Stripe" después de este fix **sí va a poblar** monto neto/bruto/fee correctamente para los pagos Stripe (porque ahora usamos retrieve por ID, no metadata).

## Resultado esperado

- Botón "Sincronizar Stripe" actualiza correctamente los 2 ingresos reales de Stripe con: monto neto (descontando comisión), bandera verde "Verificado en Stripe", estatus real de payout (Pendiente / En tránsito / Depositado el DD/MM).
- Los ingresos por transferencia dejan de mostrar "Sin verificar / Pendiente" engañoso y muestran "—" o "Manual".
- Futuras inscripciones Stripe se sincronizan automáticamente vía webhook (ya funciona) **y** son rastreables al instante.
