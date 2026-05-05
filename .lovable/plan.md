
# Finanzas: monto neto + verificación Stripe + estatus de payout

## Contexto
Hoy en `Finanzas → Ingresos`, la columna **Monto** muestra `ingresos.monto`, que se llena en `stripe-webhook` con `session.amount_total` (el monto **bruto** que el cliente pagó). Esto incluye la comisión de Stripe, así que la suma no refleja lo que realmente cae en la cuenta bancaria de Masters.

Tampoco hay manera de saber visualmente:
- Si la transacción está realmente confirmada en Stripe (`charge.status = succeeded`).
- Si Stripe ya hizo el payout de ese cobro a la cuenta bancaria de Masters.

## Cambios

### 1. Base de datos — nuevas columnas en `ingresos`
Migración para agregar:
- `monto_bruto` (int, cents) — lo que pagó el cliente
- `stripe_fee` (int, cents) — comisión de Stripe
- `monto_neto` (int, cents) — lo que cae a la cuenta (bruto − fee)
- `stripe_charge_id` (text)
- `stripe_balance_transaction_id` (text)
- `stripe_payment_intent_id` (text)
- `stripe_verified` (boolean, default false) — `charge.status === 'succeeded'` confirmado vía API
- `stripe_verified_at` (timestamptz)
- `stripe_payout_id` (text)
- `stripe_payout_status` (text) — `pending` / `in_transit` / `paid` / `failed` / `n/a`
- `stripe_payout_arrival_date` (date)
- `stripe_last_synced_at` (timestamptz)

`monto` se conserva por compatibilidad pero pasará a representar el **neto** (lo que se suma en KPIs e ingresos reales).

### 2. `supabase/functions/stripe-webhook/index.ts`
Al procesar un pago:
1. Tomar `session.payment_intent` → expandir charge: `stripe.paymentIntents.retrieve(pi, { expand: ['latest_charge.balance_transaction'] })`.
2. Extraer: `charge.id`, `charge.status`, `balance_transaction.fee`, `balance_transaction.net`, `balance_transaction.id`.
3. Upsert en `ingresos` con:
   - `monto = net` (lo que cae a la cuenta)
   - `monto_bruto`, `stripe_fee`, `monto_neto`, `stripe_charge_id`, `stripe_balance_transaction_id`, `stripe_payment_intent_id`
   - `stripe_verified = (charge.status === 'succeeded')`, `stripe_verified_at = now()`
   - `stripe_payout_status = 'pending'` (aún no se conoce payout al momento del cobro)

### 3. Nueva edge function: `stripe-payout-sync`
- Lista `ingresos` con `stripe_balance_transaction_id IS NOT NULL` y `stripe_payout_status IN ('pending','in_transit', NULL)` de los últimos 60 días.
- Para cada uno: `stripe.balanceTransactions.retrieve(bt_id)` → si `bt.status === 'available'` y `bt.source` tiene payout asociado, consultar `stripe.payouts.retrieve(payout_id)`.
- Actualizar `stripe_payout_id`, `stripe_payout_status` (`paid` / `in_transit` / `pending` / `failed`), `stripe_payout_arrival_date`, `stripe_last_synced_at`.
- Se invoca on-demand desde un botón "Sincronizar payouts" en Finanzas. (Más adelante se puede agendar con cron.)

### 4. Backfill — edge function `stripe-ingresos-backfill`
One-shot (botón en Admin/Finanzas): recorre ingresos `tipo='inscripcion'` ya `PAGADO` sin `stripe_charge_id`, busca el PaymentIntent por `referencia` o por la `inscripcion_id` en metadata de Stripe, y rellena bruto/fee/neto/charge/payout. Actualiza `monto` al neto.

### 5. UI — `src/pages/Finanzas.tsx` (tabla de Ingresos)
- Renombrar columna **Monto** a **Neto a cuenta** y mostrar `monto_neto ?? monto`. Tooltip muestra `bruto − comisión = neto`.
- Nueva columna **Stripe** (solo para `tipo='inscripcion'`):
  - Badge verde "✓ Verificado" si `stripe_verified=true`
  - Badge ámbar "Sin verificar" si `stripe_verified=false` y hay `stripe_charge_id`
  - "—" si no aplica (efectivo / SPEI manual)
- Nueva columna **Payout a banco**:
  - `paid` → badge verde "Depositado" + fecha (`arrival_date`)
  - `in_transit` → badge azul "En tránsito"
  - `pending` → badge ámbar "Pendiente"
  - `failed` → badge rojo "Falló"
  - "—" para ingresos no-Stripe
- KPIs (`totalIngresos`, gráficas) usan el neto automáticamente porque `monto` ya guarda neto.
- Botón **"Sincronizar Stripe"** arriba de la tabla → invoca `stripe-payout-sync` y refresca.

### 6. Detalles técnicos
- El bruto sigue disponible para reconciliación con Stripe (panel `StripeReconcilePanel` ya existente sigue usando `referencia`/PI).
- La comisión Stripe se contabiliza implícitamente como gasto (la diferencia entre bruto y neto). Si más adelante se quiere reflejar como `gasto` formal, se puede agregar; por ahora basta con que ingresos refleje neto real.
- `monto` se actualiza a neto en el webhook; cualquier código existente que sume `ingresos.monto` automáticamente refleja ingreso real a cuenta.

## Archivos a modificar/crear
- Migración SQL (nuevas columnas en `ingresos`)
- `supabase/functions/stripe-webhook/index.ts` (extraer fee/net + verificar)
- `supabase/functions/stripe-payout-sync/index.ts` (nuevo)
- `supabase/functions/stripe-ingresos-backfill/index.ts` (nuevo, one-shot)
- `src/pages/Finanzas.tsx` (columnas + botón sync + tipo del select de ingresos)

## Fuera de alcance
- Cron automático del payout-sync (se puede agregar después con pg_cron si lo pides).
- Mover comisión Stripe a tabla `gastos` (queda como diferencia bruto−neto).
