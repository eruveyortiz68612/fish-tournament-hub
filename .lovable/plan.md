

## Plan: Permitir reembolso de pagos huérfanos + corregir caso Nicolás

### Problema detectado

El reembolso que **DEBE** procesarse es `pi_3TLAXkRtPVjPGUwK1dJyV6Wv` ($1,305.68, perez.zepeda15), pero:
- En BD esa inscripción está como `PENDIENTE_PAGO` con `referencia: NULL` (nunca se vinculó porque el webhook no existía en abril 11).
- El panel de duplicados solo muestra el botón "Reembolsar" en la inscripción que tiene `referencia` → muestra el botón en el lado equivocado ($1,308.11 pagado correctamente).

### Cambios

**1. Reconciliar el caso Nicolás (migración SQL)**

Vincular el PI huérfano a su inscripción:
```sql
UPDATE inscripciones
SET referencia = 'pi_3TLAXkRtPVjPGUwK1dJyV6Wv',
    estado_pago = 'PAGADO',
    updated_at = now()
WHERE id = '6b478bc3-f6b3-416b-b6e2-07c8c0d61843';

INSERT INTO ingresos (torneo_id, tipo, origen, monto, referencia, fecha, metodo_pago, ...)
SELECT torneo_id, 'inscripcion', 'Inscripción Stripe - Nicolas perez zepeda',
       130568, 'pi_3TLAXkRtPVjPGUwK1dJyV6Wv', '2026-04-11 23:02:24+00', 'stripe', ...
FROM inscripciones WHERE id = '6b478bc3-f6b3-416b-b6e2-07c8c0d61843'
AND NOT EXISTS (SELECT 1 FROM ingresos WHERE referencia = 'pi_3TLAXkRtPVjPGUwK1dJyV6Wv');
```

Ahora ambas aparecen como PAGADO con su PI, y el detector de duplicados muestra el botón "Reembolsar" en cada una. El usuario podrá click en el de $1,305.68.

**2. Mejorar `StripeReconcilePanel` — detector de duplicados**

Mostrar **dos botones** por tarjeta cuando ambas son PAGADO:
- "Reembolsar este pago ($1,305.68)" — sobre el lado del 11 abr.
- "Reembolsar este pago ($1,308.11)" — sobre el lado del 13 abr.

Actualmente solo muestra uno. Además mostrar visualmente cuál fue primero (más antiguo = sugerido para conservar) con badge "Más reciente / Más antiguo".

**3. Reembolso manual por Payment Intent (bonus)**

Agregar en la pestaña "Reembolsos" del Admin un botón **"Reembolsar por Payment Intent"** que abre un dialog donde el admin pega cualquier `pi_xxx` + razón + motivo, sin necesidad de tener inscripción vinculada. Esto cubre futuros casos de pagos huérfanos detectados directamente en Stripe.

### Acción inmediata para el usuario

Después del paso 1+2, el usuario va a `/admin` → "Conciliación Stripe" → sección "Posibles pagos duplicados", y ahí podrá clickar "Reembolsar este pago" sobre **el de $1,305.68 del 11 abr** con razón `duplicate` y motivo "Inscripción duplicada — equipo se re-inscribió 13/abr con perez.zepedaq5".

### Archivos a tocar

- `supabase/migrations/<nuevo>.sql` — UPDATE inscripción + INSERT ingreso para reconciliar el PI huérfano de Nicolás.
- `src/components/admin/StripeReconcilePanel.tsx` — mostrar botón "Reembolsar" en cada inscripción PAGADO del grupo duplicado, con badge de antigüedad.
- `src/components/admin/ReembolsosHistorial.tsx` — agregar botón "Reembolso por Payment Intent" arriba del historial.
- `src/components/admin/RefundDialog.tsx` — soportar uso sin `inscripcion_id` (solo PI manual).

### Lo que NO se hará

- No se reembolsa automáticamente — el usuario hace el click final desde la UI.
- No se modifica el edge function `stripe-refund` (ya soporta `inscripcion_id` opcional).

