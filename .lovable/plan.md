

## Plan: Agregar comisión de Stripe al checkout

### Contexto
Stripe cobra 3.6% + $3 MXN por transacción en México. Actualmente el costo lo absorbe el organizador. El objetivo es trasladar esta comisión al usuario, mostrándola de forma transparente.

### Fórmula
Para que el organizador reciba el monto neto exacto:
```text
comision = (subtotal * 0.036) + 300   (en centavos, $3 MXN = 300 centavos)
total_con_comision = subtotal + comision
```

### Cambios necesarios

**1. Frontend - ResumenInscripcion.tsx**
- Calcular la comisión de Stripe (3.6% + $3 MXN) sobre el subtotal
- Mostrar una línea adicional "Comisión por procesamiento de pago" entre el subtotal y el total
- Actualizar el total para incluir la comisión
- Solo mostrar la comisión cuando el método de pago es Stripe (agregar prop `metodoPago`)

**2. Frontend - Inscripcion.tsx**
- Pasar el método de pago seleccionado como prop a `ResumenInscripcion`
- Calcular el monto de la comisión y agregarlo como un line_item adicional con `price_data` en la llamada a `create-checkout`
- El line_item de comisión usará `price_data` inline (nombre: "Comisión por procesamiento") ya que es un monto variable

**3. Edge Function - create-checkout/index.ts**
- Aceptar line_items que incluyan tanto `price` (IDs existentes) como `price_data` (para la comisión dinámica)
- No requiere cambios estructurales ya que Stripe acepta ambos formatos en `line_items`

**4. Edge Function - upgrade-pollas-checkout/index.ts**
- Aplicar la misma lógica de comisión al flujo de upgrade de pollas

### Detalles técnicos
- La comisión se calcula en centavos (el sistema ya maneja montos en centavos)
- Se usa `price_data` para el line_item de comisión porque el monto es variable
- La comisión solo aplica cuando se paga con Stripe, no con transferencia bancaria

