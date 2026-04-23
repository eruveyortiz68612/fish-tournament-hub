

## Plan: Opción D Híbrida + Conciliación manual rápida

### Regla de "Transferido"

**Stripe** (estricto, sin cambios): solo cuenta cuando hay `net_amount` real de la API. Sin neto = `—` y suma 0.

**Manual** (relajado por default): cuenta como transferido el monto bruto **a menos que** el ingreso esté marcado como `pendiente_confirmacion = true`.

### Conciliación manual rápida (checklist)

Nueva columna `confirmado_manual` en cada fila de la tabla "Historial de Ingresos" (solo para ingresos manuales):
- **Checkbox verde ✓** si está confirmado (default para registros nuevos y existentes).
- **Checkbox vacío** si está pendiente. Al destildarlo, se marca como `pendiente_confirmacion = true` y deja de sumar al KPI.
- Tooltip: "Marcar como pendiente si aún no llega el dinero a la cuenta de MDG".
- Click registra `confirmado_at` (timestamp) y `confirmado_por` (user_id) para auditoría.

Bonus: botón en el header de la columna **"Marcar todos como confirmados"** / **"Desmarcar todos"** para operación masiva mientras se hace la migración inicial de los 23 registros.

### Comportamiento detallado

| Caso | Valor mostrado | Suma a totales |
|---|---|---|
| Stripe `succeeded` con `net_amount` + payout pagado | Neto real `✓` verde | Sí |
| Stripe `succeeded` con `net_amount` + payout en tránsito | Neto real `⏳` ámbar | Sí |
| Stripe `succeeded` sin `net_amount` propagado | `—` gris | No |
| Stripe `pending`/`processing`/etc. | `—` gris | No |
| Stripe en fallo | `$0` rojo `✗` | No |
| Manual con `pendiente_confirmacion = false` (default) | Monto bruto `✓` verde | Sí |
| Manual con `pendiente_confirmacion = true` | Monto bruto en gris + `⏳` "Pendiente de confirmar" | No |
| Manual conciliado contra `movimientos_bancarios` | Monto del movimiento `✓` verde brillante | Sí |

### Cambios técnicos

**Migración SQL** (nueva tabla schema):
```sql
ALTER TABLE public.ingresos
  ADD COLUMN pendiente_confirmacion boolean NOT NULL DEFAULT false,
  ADD COLUMN confirmado_at timestamptz,
  ADD COLUMN confirmado_por uuid;
```
- Default `false` = todos los 23 registros existentes quedan automáticamente como "confirmados" → KPIs vuelven a verse normales de inmediato.
- Solo aplica a ingresos manuales; los Stripe ignoran este campo (siguen reglas estrictas).

**`src/pages/Finanzas.tsx`:**
- `getMontoTransferido` para manual:
  - Si hay `movimiento_bancario` conciliado → usar ese monto, fuente `banco`.
  - Si `pendiente_confirmacion = true` → `monto: 0`, fuente `pendiente`.
  - Default → `monto: ing.monto`, fuente `manual_confirmado`.
- Render de celda "Transferido": agregar caso `pendiente` en gris con tooltip.
- Nueva columna **"Confirmado"** en la tabla con checkbox interactivo (solo manual). Al click hace `UPDATE ingresos SET pendiente_confirmacion = !$1, confirmado_at = now(), confirmado_por = auth.uid()`.
- Botones en header de columna para acción masiva.
- KPI sub-texto: `"$X transferido · $Y pendiente de confirmar"` (manuales pendientes + Stripe sin neto).

**`src/lib/torneoConfig.ts`:** sin cambios funcionales.

### Resultado esperado
- Hoy mismo: los 23 ingresos manuales suman como confirmados → KPI vuelve a `~$38k`.
- Operativamente: si registras un ingreso "esperado" que aún no llega, lo destildas y deja de sumar.
- A futuro: cuando llegue la conciliación automática, los registros con `movimiento_bancario` conciliado tendrán prioridad y mostrarán el monto real depositado.

### Archivos
- **Nueva migración SQL** en `supabase/migrations/` — agregar 3 columnas a `ingresos`.
- **Modificar** `src/pages/Finanzas.tsx` — lógica de `getMontoTransferido`, nueva columna checkbox, handler de toggle, acciones masivas en header, sub-texto del KPI.

