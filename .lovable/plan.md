

## Plan: Corregir Cálculo de Comisión Stripe

### Problema

La fórmula actual calcula la comisión sobre el **subtotal**, pero Stripe cobra su comisión sobre el **total cobrado** (subtotal + comisión). Esto causa un déficit circular: con un subtotal de $1,250 MXN, se cobra $1,305.68 pero Stripe descuenta $58.00 del total, dejando solo $1,247.68 en vez de los $1,250 íntegros.

### Fórmula correcta

Stripe México cobra: **(monto_total × 3.6% + $3 MXN) × 1.16 IVA**

Para recibir exactamente el subtotal `R`, hay que resolver:
```text
T - (T × 0.036 + 300) × 1.16 = R
T × (1 - 0.04176) = R + 348
T = (R + 348) / 0.95824
comisión = T - R
```

Con R = 125,000 centavos ($1,250): T = $1,308.11 → fee Stripe = $58.11 → neto = $1,250.00

### Cambios (3 archivos)

1. **`src/components/inscripcion/MetodoPagoSelection.tsx`** (línea 63) — Actualizar fórmula de display
2. **`src/pages/Inscripcion.tsx`** (líneas 397, 660) — Actualizar fórmula de cálculo real y line items
3. **`src/components/equipo/MejorarPollasModal.tsx`** (líneas 188, 261) — Actualizar fórmula para mejora de pollas

En todos los casos reemplazar:
```typescript
// ANTES (incorrecto)
const comisionStripe = Math.round((subtotal * 0.036 + 300) * 1.16);

// DESPUÉS (correcto)
const totalConComision = Math.ceil((subtotal + 348) / 0.95824);
const comisionStripe = totalConComision - subtotal;
```

