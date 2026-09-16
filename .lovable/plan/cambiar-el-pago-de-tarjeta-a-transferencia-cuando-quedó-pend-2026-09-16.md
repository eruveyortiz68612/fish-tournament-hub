# Cambiar el pago de tarjeta a transferencia cuando quedó pendiente

## Qué pasa hoy

El equipo "La bonita" se registró el 16 de septiembre eligiendo tarjeta y nunca completó el pago, así que su inscripción quedó en "Pendiente de pago" por $20,875.23 (ese monto ya incluye la comisión por tarjeta).

Cuando vuelve a entrar, la app le muestra la pantalla "Pago Pendiente" con un solo botón: "Continuar al Pago", que siempre lo manda a la pantalla de tarjeta. No hay forma de regresar ni de cambiar a transferencia.

## Qué se va a hacer

1. En la pantalla "Pago Pendiente" se agrega un segundo botón: **"Pagar por transferencia"**.
2. Al elegirlo aparece la misma pantalla de transferencia que en la inscripción normal: los datos bancarios reales (Santander y Banorte), el aviso de que finanzas debe validar, y la carga del comprobante (hasta 5 archivos: JPG, PNG, WEBP, HEIC o PDF, máximo 10 MB cada uno).
3. Al enviar:
   - El monto se recalcula **sin la comisión de tarjeta** (queda el costo real de inscripción más pollas).
   - La inscripción pasa a método "transferencia" y estado "En revisión".
   - Se guardan los comprobantes y el usuario ve la pantalla de "Inscripción en revisión".
4. Se agrega el mismo botón en la pantalla de "Inscripción en revisión / esperando pago" a la que se llega desde el correo o el enlace directo, para que también puedan cambiarse ahí.
5. También se deja un botón "Atrás" para volver a la elección de método sin quedar atrapado.

Finanzas verá esta inscripción igual que cualquier otra pendiente por transferencia, con sus comprobantes, para aprobarla o rechazarla.

## Caso puntual de La bonita

Si prefieres, después de publicar el cambio podemos dejar su inscripción lista para que suba el comprobante sin la comisión de tarjeta; con el cambio de arriba ellos mismos podrán hacerlo desde la app.

## Detalles técnicos

- `src/pages/Inscripcion.tsx`, bloque `pendingPaymentInscripcion` (líneas ~846-980): nuevo estado local `modoTransferencia`; cuando está activo se renderiza `MetodoPagoSelection` limitado a transferencia (o el bloque de transferencia directo) en lugar de las tarjetas de botones.
- Recalcular subtotal igual que en `handleRetryPayment` (`getInscripcionPriceData()` + suma de `inscripcion_pollas.pollas.monto`) y usarlo como nuevo `total`, sin sumar la comisión `Math.ceil((sub+348)/0.95824) - sub`.
- Subida a bucket `comprobantes` con nombres `inscripcion_${inscripcionId}_${ts}_${i}.${ext}`; múltiples rutas separadas por coma en `ficha_url` (mismo patrón ya usado en pollas), sin cambios de esquema.
- `update` a `inscripciones`: `metodo_pago: 'transferencia'`, `estado_pago: 'EN_REVISION'`, `total`, `ficha_url`; luego `navigate('/inscripcion/pendiente?inscripcion_id=...')`.
- `src/pages/InscripcionPendiente.tsx`: junto a "Volver a abrir página de pago" se añade el mismo flujo de cambio a transferencia reutilizando el componente extraído.
- Se extrae el bloque de transferencia (datos bancarios + selector múltiple de comprobantes) a un componente reutilizable, p. ej. `src/components/inscripcion/CambiarATransferencia.tsx`, usado por ambas pantallas.
- El visor de Finanzas (`InscripcionesPendientes.tsx`) ya soporta varias rutas separadas por coma.
