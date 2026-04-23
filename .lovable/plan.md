

## Problema

En "Transferido" estamos mostrando el **monto bruto** (`$1,308.11` en tu captura) cuando un ingreso manual aún no tiene movimiento bancario conciliado, con un icono ámbar `⏳`. Eso da a entender que ese dinero **ya llegó** a la cuenta de MDG, cuando en realidad nunca se ha confirmado. El número es engañoso y contamina los KPIs (suma como si ya estuviera depositado).

Lo mismo ocurre en estados Stripe sin neto real (`stripe_estimado`): mostramos un valor con `~` que también **se suma a totales**, inflando el balance con dinero que aún no llega.

## Solución

Regla unificada: la columna "Transferido" y los KPIs solo cuentan dinero **realmente depositado** en la cuenta de MDG. Todo lo demás se muestra como `—` (pendiente) y suma `0`.

### Tabla de comportamiento ajustada

| Caso | Valor mostrado | Suma a totales |
|---|---|---|
| Stripe `succeeded` con `payout_paid=true` | Neto real con `✓` verde | Sí, neto real |
| Stripe `succeeded` con neto pero payout pendiente | Neto real con `⏳` ámbar + tooltip "En tránsito a banco" | Sí, neto real (ya es dinero de MDG) |
| Stripe `succeeded` sin neto propagado aún | `—` gris + tooltip "Stripe aún no reporta neto" | No |
| Stripe `pending` / `processing` / `requires_action` / etc. | `—` gris + tooltip con estado | No |
| Stripe en estado de fallo | `$0` con `✗` rojo | No |
| Manual conciliado con movimiento bancario | Monto del movimiento con `✓` verde | Sí |
| Manual sin conciliar | `—` gris + tooltip "Pendiente de conciliar" | No |

### Cambios concretos

**`src/pages/Finanzas.tsx` — `getMontoTransferido`:**
- `stripe_estimado` → cambiar a `stripe_pendiente`: devolver `monto: 0`, no estimar.
- `esperado` (manual sin conciliar): devolver `monto: 0` en vez de `ing.monto`.
- Mantener `stripe` (con net real) y `banco` como únicos casos que aportan dinero real.

**Render de la celda "Transferido":**
- Casos sin transferencia confirmada (`stripe_pendiente`, `esperado`): mostrar guion `—` en gris (igual que "Cobro Stripe" cuando no aplica), con tooltip explicando por qué está pendiente.
- Casos `stripe` y `banco`: seguir mostrando el neto con icono.
- Caso `fallido`: `$0` con `✗` rojo.

**Indicador bajo el KPI de Ingresos:**
Cambiar a `"$X transferido · $Y pendiente de confirmar"` para que veas de un golpe cuánto dinero ya está realmente en la cuenta vs. cuánto aún falta verificar.

**`src/lib/torneoConfig.ts`:**
- `estimarNetoStripe` deja de usarse en este flujo. Lo dejo en el archivo (puede servir para previsualizaciones futuras) pero ya no afecta totales.

### Resultado esperado en tu captura
Esa fila `$1,308.11` manual sin conciliar pasaría a mostrar:
- Monto cobrado: `$1,308.11` (verde, sin cambios)
- Cobro Stripe: `—`
- **Transferido: `—`** (gris, tooltip: "Pendiente de conciliar con movimiento bancario")
- KPI Ingresos: ya **no** suma esos $1,308.11 hasta que se concilie

### Archivos a modificar
- `src/pages/Finanzas.tsx` — lógica de `getMontoTransferido`, render de celda Transferido, texto del indicador de cobertura.
- `src/lib/torneoConfig.ts` — sin cambios funcionales (helper queda como utilidad opcional).

