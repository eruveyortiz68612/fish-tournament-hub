

## Plan: Mostrar reembolsos en el dashboard de Finanzas

### Estado actual confirmado en BD

- El reembolso de Nicolás SÍ se procesó: `ingreso.reembolsado_at = 2026-04-19 23:36:29`, `refund_id: re_3TLAXkRtPVjPGUwK1AbTuBs8` registrado en `reembolsos_log`.
- Stripe ya tiene el refund creado (status `succeeded` o `pending` según banco).
- **Bug**: `src/pages/Finanzas.tsx` no usa la columna `reembolsado_at` para nada — por eso el ingreso sigue contando en totales y aparece sin marca visual.

### Cambios

**1. Excluir ingresos reembolsados de los totales (KPIs y gráficos)**

En `Finanzas.tsx`:
- `totalIngresos`, `ingresosPorTipo`, `ingresosVsGastosChart` → filtrar `i.reembolsado_at == null` antes de sumar.
- El balance mostrado deja de incluir el dinero reembolsado (es lo correcto contable).

**2. Mostrar el ingreso reembolsado en la tabla con badge "Reembolsado"**

- Mantener el ingreso visible en la tabla "Historial de Ingresos" (no ocultarlo — auditoría).
- Si `reembolsado_at != null`:
  - Agregar columna/badge "**Reembolsado**" (color destructive/warning) junto al tipo.
  - Tachar el monto (`line-through`) en gris para mostrar visualmente que ya no cuenta.
  - Tooltip: "Reembolsado el {fecha} — refund {refund_id}".
- Para enriquecer con `refund_id`, hacer un JOIN ligero: traer `reembolsos_log` por `payment_intent` y mapear.

**3. Sincronización con Stripe (estado real del refund)**

Stripe puede devolver:
- `succeeded` — reembolso completado.
- `pending` — esperando confirmación bancaria (1-10 días).
- `failed` — falló.

Actualmente solo guardamos el snapshot inicial. Para que el dashboard refleje el estado real:
- **Opción A (simple, recomendada)**: agregar columna `reembolsos_log.status text` (default `'pending'`), y un botón "Sincronizar estado" en la pestaña Reembolsos que consulta `stripe.refunds.retrieve(refund_id)` por cada log y actualiza el status. El badge en Ingresos muestra "Reembolso pendiente" vs "Reembolsado".
- **Opción B (automática)**: extender `stripe-webhook` para escuchar eventos `charge.refund.updated` / `refund.updated` y actualizar `reembolsos_log.status` automáticamente. Más limpio pero requiere configurar el evento en Stripe.

**Recomiendo Opción A ahora** (ya tienes el botón manual en la UI) y dejar la B como mejora futura.

**4. Migración SQL**

```sql
ALTER TABLE public.reembolsos_log 
  ADD COLUMN status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','succeeded','failed','canceled'));

-- Marcar el de Nicolás como succeeded ya que Stripe lo confirmó
UPDATE public.reembolsos_log 
SET status = 'succeeded' 
WHERE refund_id = 're_3TLAXkRtPVjPGUwK1AbTuBs8';
```

**5. Edge function nueva: `stripe-refund-sync`**

- Solo admin/finanzas.
- Recibe `{ refund_id?: string }` opcional. Si viene → sincroniza ese; si no → todos los `pending`.
- Por cada log: `stripe.refunds.retrieve(refund_id)` → `update reembolsos_log set status = refund.status`.
- Devuelve `{ updated: n }`.

**6. UI: botón "Sincronizar con Stripe" en `ReembolsosHistorial`**

- Junto al botón "Reembolsar por Payment Intent".
- Al hacer click llama `stripe-refund-sync` y refresca la lista.
- Cada fila muestra badge de status: `pending` (amarillo), `succeeded` (verde), `failed` (rojo).

### Resultado esperado

Después de esto, en `/finanzas`:
- Total de ingresos baja $1,305.68 (deja de contar el reembolsado).
- En "Historial de Ingresos" verás la fila de Nicolas perez zepeda con monto tachado y badge naranja "Reembolso pendiente" (o verde "Reembolsado" tras sincronizar).
- En la pestaña "Reembolsos" del Admin podrás clickar "Sincronizar con Stripe" para actualizar estados.

### Archivos a tocar

- `supabase/migrations/<nuevo>.sql` — agregar `reembolsos_log.status` + UPDATE inicial.
- `supabase/functions/stripe-refund-sync/index.ts` — nuevo.
- `supabase/config.toml` — registrar la nueva función.
- `supabase/functions/stripe-refund/index.ts` — guardar `status: refund.status` al crear el log inicial.
- `src/pages/Finanzas.tsx` — filtrar reembolsados de totales/gráficos + badge + tachado en tabla + cargar `reembolsos_log` por `payment_intent`.
- `src/components/admin/ReembolsosHistorial.tsx` — botón "Sincronizar con Stripe" + columna status con badge.

### Lo que NO se hará

- No se elimina el ingreso (queda visible para auditoría).
- No se implementa webhook automático de refund (queda como mejora futura — Opción B).
- No se modifica `DashboardStats` ni `ResumenEjecutivo` (a menos que también lean `ingresos` directamente — lo verificaré al implementar).

