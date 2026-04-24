

## Plan: Columna "Payout" universal con todos los estados posibles

Se amplía el plan anterior para que la columna **"Payout"** del Historial de Ingresos cubra **todas las filas** (Stripe y manuales) y refleje cualquier problema de cobro, no solo los depósitos exitosos.

### Estados que mostrará la columna "Payout"

| Caso | Badge | Color | Tooltip |
|---|---|---|---|
| Stripe + payout `paid` | `✓ po_1ABC · 22-abr` | Verde | "Depositado en cuenta MDG el 22-abr-2026 · Monto neto $X" |
| Stripe + payout `pending`/`in_transit` | `⏳ po_2DEF · llega 24-abr` | Ámbar | "En camino al banco, fecha estimada 24-abr" |
| Stripe + payout `failed` o `canceled` | `⚠ Payout fallido` | Rojo | "El depósito po_X falló: <reason>. Revisar Stripe." |
| Stripe `succeeded` sin payout aún | `⏸ Sin programar` | Gris | "Cobro recibido en Stripe, aún no se programa depósito" |
| Stripe `pending`/`processing` (cobro no completado) | `⏱ Cobro en proceso` | Azul claro | "Stripe aún no confirma el cobro" |
| Stripe `requires_action` / `requires_payment_method` | `⚠ Acción requerida` | Naranja | "El cliente necesita completar autenticación 3DS o cambiar método" |
| Stripe `failed` / `canceled` | `✗ Cobro fallido` | Rojo | "El cargo en Stripe falló: <last_payment_error>" |
| Stripe con disputa (`disputed`) | `⚠ En disputa` | Rojo oscuro | "Hay una disputa abierta en Stripe, monto retenido" |
| Stripe reembolsado total | `↩ Reembolsado` | Morado | "Cargo reembolsado el <fecha>, no aplica payout" |
| Stripe reembolsado parcial | `↩ Reembolso parcial` | Morado claro | "Reembolso parcial $X de $Y" |
| Manual SPEI confirmado | `✓ SPEI recibido` | Verde | "Confirmado manualmente como recibido" |
| Manual SPEI conciliado con `movimientos_bancarios` | `✓ Conciliado banco · 21-abr` | Verde brillante | "Match con movimiento bancario id=X" |
| Manual SPEI pendiente (`pendiente_confirmacion = true`) | `⏳ SPEI pendiente` | Gris | "Aún no se ha confirmado la recepción" |
| Manual efectivo / otro | `💵 Efectivo` | Neutro | "Pago en efectivo, no aplica payout" |
| Sin clasificar / error de datos | `❓ Desconocido` | Gris oscuro | "No se pudo determinar el estado del pago" |

Cada badge es clickeable cuando aplique:
- Stripe: abre modal lateral con detalle del PaymentIntent (estado, charges, refunds, payout, last_error).
- Conciliado banco: abre el movimiento bancario relacionado.
- Manual pendiente: muestra el checkbox de confirmación rápida.

### Datos que devuelve `stripe-payouts-summary` (ampliado)

Para **cada cobro Stripe** (no solo los exitosos), incluir ahora:
```json
{
  "pi": "pi_...",
  "status": "succeeded|processing|requires_action|requires_payment_method|canceled|failed",
  "last_payment_error": { "code": "...", "message": "..." } | null,
  "disputed": false,
  "refunded": false,
  "amount_refunded": 0,
  "gross": 130811,
  "net": 126150,
  "fee": 4661,
  "payout": {
    "id": "po_..." | null,
    "status": "paid|pending|in_transit|failed|canceled" | null,
    "arrival_date": "2026-04-24" | null,
    "failure_message": "..." | null
  }
}
```

La función ahora pagina también `paymentIntents.list` (no solo balance transactions) para capturar **PI con estados no exitosos** que no producen balance transaction. El merge en cliente garantiza que cualquier PI registrado en `inscripciones.referencia` tenga su entrada en `chargeMap` con el estado correcto.

### Cambios técnicos adicionales sobre el plan anterior

**`supabase/functions/stripe-payouts-summary/index.ts`**:
- Además de `balanceTransactions.list`, listar `paymentIntents.list({ limit: 100, created: { gte } })` con expansión `data.latest_charge.balance_transaction`, `data.latest_charge.refunds`, `data.charges.data.dispute`.
- Construir un mapa unificado por `pi_` con todos los campos arriba.
- Para sesiones `cs_...`, expandir `payment_intent` y aplicar misma lógica.
- Devolver también un array `problem_charges` con los PI que tengan `failed`, `requires_action`, `disputed`, o payout `failed` para alimentar una tarjeta de alertas.

**`src/pages/Finanzas.tsx`**:
- Renombrar la idea de la columna a **"Estado / Payout"** (o mantener "Payout" si entra en el ancho).
- Función helper `renderPayoutBadge(ingreso, isStripe, stripeData, movimientoBancario)` que produce el badge correcto según los 14 casos de la tabla.
- Construir `chargeStatusMap` (Map<pi_, fullStripeData>) en lugar de solo `chargeToPayoutMap`, para poder pintar fallidos, disputas y reembolsos.
- Para manuales, usar la lógica existente (`pendiente_confirmacion`, conciliación con `movimientos_bancarios`, tipo de pago).
- Modal lateral reutilizable `StripeChargeDetailDialog` que muestra el JSON resumido del PI cuando se hace click en el badge Stripe (estado, errores, refunds, payout, fees).

**Nueva tarjeta de alertas (opcional, encima del KPI)**:
```
⚠ 2 cobros con problemas
  • pi_X · Equipo Marlins · Tarjeta declinada (card_declined)
  • pi_Y · Equipo Vela · Disputa abierta el 20-abr — $1,308.11 retenido
```
Solo aparece si `problem_charges.length > 0`. Click sobre un item enfoca la fila correspondiente en el historial.

### Resultado esperado

- La columna "Payout" deja de mostrar `—` ambiguo: **siempre** dice algo accionable (recibido, en camino, fallido, en proceso, pendiente, reembolsado, etc.).
- Los problemas de cobro Stripe (declines, 3DS sin completar, disputas, payouts fallidos) se ven inmediatamente en la fila y en la tarjeta de alertas.
- Los SPEI mantienen su flujo de confirmación manual con checkbox.
- La sección colapsable de "Payouts de Stripe" sigue mostrando el desglose por depósito; los cobros con problema aparecen también ahí en una sección "Sin payout — con problema".

### Archivos

- **Nueva**: `supabase/functions/stripe-payouts-summary/index.ts` — agrega listado de PaymentIntents, expansión de refunds/disputes/last_payment_error, y array `problem_charges`.
- **Modificar**: `src/pages/Finanzas.tsx` — `chargeStatusMap` unificado, helper `renderPayoutBadge` con 14 casos, columna "Payout" universal, tarjeta de alertas, modal de detalle Stripe.
- **Modificar**: `supabase/config.toml` — bloque `[functions.stripe-payouts-summary]` con `verify_jwt = true`.

