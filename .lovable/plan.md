

# Plan: Mostrar comisión Stripe en resumen y evitar registro sin pago

## Problemas identificados

1. **Resumen no muestra la comisión Stripe en el total**: El componente `ResumenInscripcion` recibe `metodoPago` como prop pero nunca se le pasa desde `Inscripcion.tsx` (línea 733-744). El total siempre muestra solo el subtotal.

2. **Equipo se registra sin pagar**: El flujo crea equipo + inscripción en la base de datos *antes* de que el usuario pague en Stripe. Si el pago falla o no se completa, el equipo queda registrado y bloquea futuras inscripciones.

## Cambios propuestos

### 1. Mostrar comisión en el Resumen (ResumenInscripcion)
- Asumir que al mostrar el resumen, la comisión de Stripe siempre se muestra como referencia (ya que es el método más común)
- Mostrar desglose: subtotal + comisión (3.6% + $3 MXN) = **total a pagar**
- Eliminar la nota ambigua de "* Al pagar con tarjeta se aplicará..." y en su lugar mostrar el desglose explícito

**Archivos**: `src/components/inscripcion/ResumenInscripcion.tsx`

### 2. No crear equipo/inscripción hasta que el pago se confirme (Stripe)
- Para método **Stripe**: primero crear la sesión de checkout con los datos en metadata, y solo crear equipo + inscripción después de verificar el pago (en `verificar-pago` o vía webhook)
- **Alternativa más simple**: crear equipo/inscripción con estado `PENDIENTE_PAGO`, y si el usuario tiene una inscripción con ese estado, permitirle reintentar el pago en lugar de bloquearle. Solo bloquear si el estado es `PAGADO` o `EN_REVISION`.

La alternativa simple es más robusta porque:
- No requiere reestructurar el flujo de checkout
- Permite al usuario reintentar si el pago falló
- Solo bloquea cuando ya hay un pago real confirmado o en revisión

**Archivos**: `src/pages/Inscripcion.tsx` — modificar `checkExistingInscripcion` para solo bloquear si `estado_pago` es `PAGADO` o `EN_REVISION`, y para inscripciones `PENDIENTE_PAGO` ofrecer reintentar.

### 3. Cambiar estado inicial para Stripe
- Cuando el método es `stripe`, crear inscripción con `estado_pago: "PENDIENTE_PAGO"` en vez de `"EN_REVISION"`, para distinguir que aún no se ha pagado.

**Archivos**: `src/pages/Inscripcion.tsx` línea 387

## Resultado
- El resumen mostrará: subtotal + comisión + **total real a pagar**
- Si el usuario cierra la ventana de Stripe sin pagar, podrá volver e intentar de nuevo
- Solo se bloquea la inscripción cuando hay un pago confirmado o comprobante en revisión

