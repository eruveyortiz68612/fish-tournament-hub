# Corregir la duplicación de montos en los pagos con tarjeta

## Qué encontré (verificado contra la base y contra Stripe)

Cinco equipos que pagaron su inscripción con tarjeta tienen el renglón de **pollas con el mismo monto de la inscripción ($17,500)** en lugar del monto real de sus pollas.

| Equipo | Pollas registradas hoy | Pollas correctas |
|---|---|---|
| Alecrin | $17,500 | $100,000 |
| POCOLOCO | $17,500 | $100,000 |
| Bobby's Life | $17,500 | $100,000 |
| Great Escape | $17,394.05 | $90,000 |
| Lucky charms | $17,394.05 | $40,000 |

Faltan **$342,711.90** en el total de pollas.

**Causa confirmada:** la sincronización con Stripe (`stripe-payout-sync`) toma también los renglones de pollas. Como esos renglones llevan como referencia el número de inscripción, la sincronización busca el cobro de la *inscripción* en Stripe y sobreescribe el monto de las pollas con el monto de esa inscripción. Por eso el monto aparece duplicado.

Verifiqué en Stripe el cobro de Alecrin: fue de $18,266.28 (que deja $17,500 netos tras comisión), es decir **solo la inscripción**. Las pollas de estos equipos se pagaron por transferencia, no con tarjeta. Solo esos 5 renglones de pollas quedaron contaminados; ningún otro.

## Qué se va a hacer

1. **Corregir la sincronización con Stripe** para que nunca toque un renglón de pollas cuya referencia sea una inscripción. Solo procesará renglones de inscripción y las compras de pollas hechas realmente con tarjeta (las que guardan el número de cobro `pi_...`).
2. **Blindar el monto**: la sincronización dejará de reescribir el monto cuando el cobro de Stripe no corresponde al concepto del renglón; solo actualizará banderas de verificación y depósito.
3. **Restaurar los 5 montos** de pollas a su valor real, calculado desde las pollas contratadas por cada equipo ($100,000 / $100,000 / $100,000 / $90,000 / $40,000), y limpiar en esos renglones los datos de Stripe que no les corresponden (quedan como pago manual/transferencia, que es lo que fueron).
4. **Revisión completa**: después del cambio, comparar cada renglón de pollas contra las pollas realmente contratadas y reportarte cualquier otra diferencia.

No cambia nada del reporte visual, ni de la exportación a Excel, ni de los cobros en Stripe.

## Detalle técnico

- `supabase/functions/stripe-payout-sync/index.ts`: filtrar por `tipo='inscripcion'` más `tipo='polla'` **solo** cuando `referencia` empieza con `pi_`; quitar `monto: netAmount ?? bruto` del payload salvo para inscripciones; mantener `stripe_verified`, `stripe_payout_*` y `stripe_last_synced_at`.
- Migración de datos (UPDATE puntual sobre los 5 `ingresos` afectados): `monto`/`monto_bruto`/`monto_neto` = suma de `inscripcion_pollas.aporte` de su inscripción; `stripe_payment_intent_id`, `stripe_charge_id`, `stripe_balance_transaction_id`, `stripe_fee`, `stripe_verified`, `stripe_payout_*` a NULL/false.
- Consulta de verificación final: `ingresos` tipo polla vs `sum(aporte)` por inscripción.
