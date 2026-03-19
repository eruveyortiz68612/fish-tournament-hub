
## Plan: Corregir registros y prevenir inconsistencias futuras

### Problema confirmado
El cobro fue de $13.15 MXN en vez de $13.36 MXN por un bug (ya corregido) que calculaba la comisión sobre el total antiguo (404) en vez del subtotal real (1000). Diferencia: $0.21 MXN.

### Cambios necesarios

**1. Corregir datos en la BD**
- Actualizar `inscripciones.total` de 404 a 1315 (el monto real cobrado por Stripe)
- El ingreso ya refleja 1315 (correcto, es lo que Stripe realmente cobró)

**2. Sincronizar total de inscripción al verificar pago**
- En `verificar-pago/index.ts`: además de actualizar `estado_pago`, actualizar también `total` con `session.amount_total` para que la BD siempre refleje el cobro real de Stripe
- Esto previene discrepancias futuras entre lo que se guardó al crear la inscripción y lo que Stripe realmente cobró

**3. Validar que el retry flow usa el subtotal correcto (ya corregido)**
- Confirmar que el fix anterior en `Inscripcion.tsx` (línea 646-650) calcula `rawSubtotal` correctamente desde los precios actuales, no desde `inscData.total`

### Archivos a modificar
- `supabase/functions/verificar-pago/index.ts` — agregar sincronización de `total` con `session.amount_total`
- Migración SQL — corregir el registro de inscripción 577d52dc con total=1315

### Nota
La diferencia de $0.21 MXN ya fue cobrada por Stripe y no puede revertirse. Futuros pagos usarán la fórmula correcta: `(subtotal × 0.036) + 300` sobre el subtotal real.
