
# Fix: el sync de Stripe no actualiza nada

## Diagnóstico
La función `stripe-payout-sync` corrió pero solo cargó 20 balance_transactions de payouts y **0 PaymentIntents matcheados**. Síntomas en la UI: monto sigue bruto, "Sin datos" en Stripe, payout en "—".

Causa: la versión actual usa `stripe.checkout.sessions.search()` con query syntax por metadata, que está fallando silenciosamente (cae al `catch` vacío) y por lo tanto `chargeId` siempre queda `null`, lo que hace que la fila se marque "no_pi_found" y no se actualice nada.

## Cambio
Reescribir `supabase/functions/stripe-payout-sync/index.ts` para:

1. **Pre-cargar PaymentIntents en lote** (hasta 1000, paginados, expandiendo `data.latest_charge.balance_transaction`) y construir un mapa `inscripcion_id (de pi.metadata) -> { piId, chargeId, btId, fee, net, bruto, chargeStatus }`. Esto evita usar `sessions.search` y evita 1 llamada por ingreso.
2. **Mantener** el pre-load de payouts (ya funciona — 20 BT mapeados).
3. Para cada ingreso de tipo `inscripcion`:
   - Buscar en el mapa por `referencia` (que ES el `inscripcion_id`).
   - Si lo encuentra: actualizar `monto = net`, `monto_bruto`, `monto_neto`, `stripe_fee`, `stripe_charge_id`, `stripe_balance_transaction_id`, `stripe_payment_intent_id`, `stripe_verified = true` cuando `chargeStatus === 'succeeded'`, `stripe_verified_at`.
   - Cruzar `btId` con el mapa de payouts para `stripe_payout_id`, `stripe_payout_status`, `stripe_payout_arrival_date`.
4. Logging extendido: `pis_preloaded`, `ingresos_fetched`, `no_pi_found`, `updated`, `backfilled`.
5. Devolver el contador de `pis_indexed` y `no_pi_found` en la respuesta JSON para diagnosticar desde el toast.

## Archivos
- `supabase/functions/stripe-payout-sync/index.ts` — reescritura completa.

## Verificación
Tras desplegar, presionar "Sincronizar Stripe" y revisar el toast: debe mostrar `Procesados`, `Actualizados`, `Backfill` con valores > 0. Refrescar la tabla y validar que la columna **Neto a cuenta** muestra el monto sin comisión, **Stripe** muestra "✓ Verificado" y **Payout a banco** muestra "Depositado / En tránsito / Pendiente".
