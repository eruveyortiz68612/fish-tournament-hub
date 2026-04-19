

## Plan: Panel de reembolsos Stripe en Admin

Caso de uso real: Nicolás Pérez Zepeda pagó dos veces con cuentas distintas. Necesitamos detectar y reembolsar duplicados directamente desde la app sin salir a Stripe Dashboard.

### 1. Edge function `stripe-refund` (nueva)

- `verify_jwt = true`, solo usuarios con rol `admin` o `tesorero`.
- Recibe: `{ payment_intent: string, reason: 'duplicate' | 'fraudulent' | 'requested_by_customer', inscripcion_id?: string, motivo_interno: string }`.
- Acciones:
  1. Valida rol del usuario (RLS check con `has_role`).
  2. Llama `stripe.refunds.create({ payment_intent, reason })` (reembolso total).
  3. Si `inscripcion_id` viene → marca inscripción como `RECHAZADO` con `motivo_rechazo` que incluye el refund_id y `motivo_interno`.
  4. Si existía registro en `ingresos` con esa `referencia` → lo elimina (o marca con flag `reembolsado`, ver decisión técnica abajo).
  5. Inserta registro de auditoría en nueva tabla `reembolsos_log`.
- Devuelve `{ success, refund_id, amount }`.

### 2. Migración SQL

Nueva tabla `reembolsos_log`:
- `id uuid pk`
- `payment_intent text not null`
- `refund_id text not null`
- `monto integer` (cents)
- `inscripcion_id uuid nullable references inscripciones(id)`
- `motivo text` (interno, para auditoría)
- `reason_stripe text` (duplicate / fraudulent / requested_by_customer)
- `procesado_por uuid references auth.users`
- `created_at timestamptz default now()`
- RLS: solo admin/tesorero pueden SELECT/INSERT.

### 3. UI: Detección de duplicados en `StripeReconcilePanel`

Extender el panel actual para que después de reconciliar muestre una sección **"Posibles pagos duplicados detectados"**:

- Query: agrupar `inscripciones` PAGADAS del torneo activo por nombre de equipo normalizado (sin tildes, lowercase) y detectar grupos con >1 registro.
- También detectar inscripciones `PENDIENTE_PAGO` cuyo equipo tenga nombre similar a otra ya `PAGADO`.
- Por cada duplicado mostrar tarjeta con:
  - Ambos equipos lado a lado (nombre, email, fecha, monto, estado, payment_intent).
  - Botón **"Reembolsar este pago"** en cada uno con confirmación modal.
  - Botón **"Marcar como no duplicado"** (oculta la sugerencia, guarda en localStorage o tabla).

### 4. UI: Botón manual de reembolso por inscripción

En `/equipos` (vista admin) y en el detalle de cualquier inscripción `PAGADO` con `metodo_pago = 'stripe'`, agregar menú "Acciones admin" con:
- **"Reembolsar pago"** → modal pidiendo: razón Stripe (dropdown), motivo interno (textarea obligatorio), confirmación.
- Llama `stripe-refund` edge function.
- Muestra toast con resultado y refresca lista.

### 5. Historial de reembolsos

Nueva pestaña en Admin → "Reembolsos" mostrando `reembolsos_log` con:
- Fecha, equipo, monto, payment_intent, refund_id, motivo, quién procesó.
- Solo lectura, ordenado por fecha desc.

### Decisiones técnicas

- **Ingresos**: cuando se reembolsa, eliminar el registro de `ingresos` (no soft-delete) porque el reporte financiero usa SUM directo. El `reembolsos_log` queda como evidencia auditable. Alternativa más segura: agregar columna `ingresos.reembolsado_at timestamptz` y excluir en queries — esto es más limpio para auditoría. **Recomiendo esta segunda opción.**
- **Reembolsos parciales**: por ahora solo total (cubre el 99% de casos). Parcial se puede agregar después.
- **No notificar al cliente automáticamente**: el reembolso de Stripe ya envía email automático del banco/Stripe; agregar email custom queda para iteración futura.

### Caso inmediato (Nicolás Pérez Zepeda)

Una vez implementado, desde el panel:
1. El detector de duplicados mostrará el grupo "Nicolas perez zepeda" / "Nicolás Pérez Zepeda".
2. Click en "Reembolsar" sobre el de `perez.zepeda15@gmail.com` (PI `pi_3TLAXkRtPVjPGUwK1dJyV6Wv`).
3. Razón: `duplicate`, motivo interno: "Inscripción duplicada — equipo se re-inscribió 13/abr con perez.zepedaq5".
4. Sistema reembolsa $1,305.68, marca inscripción como RECHAZADO, registra en log.

### Archivos a tocar

- `supabase/migrations/<nuevo>.sql` — tabla `reembolsos_log` + columna `ingresos.reembolsado_at` + RLS.
- `supabase/config.toml` — registrar `stripe-refund` con `verify_jwt = true`.
- `supabase/functions/stripe-refund/index.ts` — nueva.
- `src/components/admin/StripeReconcilePanel.tsx` — agregar sección de duplicados detectados.
- `src/components/admin/RefundDialog.tsx` — nuevo modal reutilizable.
- `src/components/admin/ReembolsosHistorial.tsx` — nueva pestaña.
- `src/pages/Admin.tsx` — agregar pestaña "Reembolsos".
- `src/pages/Equipos.tsx` — botón "Reembolsar" en menú admin de inscripciones pagadas Stripe.

