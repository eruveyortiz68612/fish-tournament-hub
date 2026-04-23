

## Plan: arreglar el origen real de los pagos atorados

### Diagnóstico confirmado por la captura de Stripe
- Stripe Live reporta errores reales de API el 22 abr (día de los pagos atorados):
  - `resource_missing` en `GET /v1/customers/:id` → se busca un customer que no existe.
  - `parameter_unknown` en `GET` y `POST /v1/checkout/sessions/:id` → se manda un parámetro inválido.
- El webhook activo muestra "No hay entregas en los últimos 7 días" → Stripe no está disparando eventos porque las sesiones de checkout están fallando o quedando inválidas antes de completarse.
- En paralelo, `verificar-pago` rompe con `column inscripciones.estado_pago does not exist`, lo que impide el cierre por el camino de respaldo.

Conclusión: el webhook sí existe y sí está bien configurado. El problema real son **errores de integración con la API de Stripe** y **una desincronización backend-esquema** que rompe el fallback.

### Qué voy a corregir

1. **Revisar y corregir `create-checkout`**
   - Identificar el parámetro inválido que Stripe Live rechaza (`parameter_unknown`).
   - Revisar la lógica de búsqueda/creación de customer para evitar `resource_missing` cuando un ID viejo ya no existe.
   - Asegurar que si el customer no se encuentra, se crea uno nuevo en vez de fallar.
   - Confirmar versión de API consistente con Stripe Live.

2. **Reparar `verificar-pago`**
   - Resolver el error `column inscripciones.estado_pago does not exist`.
   - Validar que la función esté operando contra el esquema correcto.
   - Mejorar el manejo de errores para que no rompa silenciosamente.

3. **Fortalecer `stripe-webhook`**
   - Agregar logging detallado por tipo de evento recibido.
   - Confirmar qué eventos están suscritos en Stripe (`checkout.session.completed`, `payment_intent.succeeded`).
   - Asegurar que la firma se valide correctamente con `STRIPE_WEBHOOK_SECRET`.

4. **Recuperar pagos atorados**
   - Ejecutar `stripe-reconciliar-pendientes` para sincronizar las 3 inscripciones en `PENDIENTE_PAGO` con referencia `cs_live_...`.
   - Confirmar que cada una pase a `PAGADO` y se registre el ingreso correspondiente.

5. **Validación end-to-end**
   - Hacer una inscripción de prueba real de monto bajo.
   - Confirmar el flujo completo: checkout → pago en Stripe → webhook recibido → inscripción `PAGADO` → ingreso registrado → success page funciona.
   - Verificar que el panel de Salud de Stripe ya no muestre errores nuevos.

### Resultado esperado
- Stripe deja de generar errores `resource_missing` y `parameter_unknown`.
- El webhook empieza a recibir entregas reales.
- `verificar-pago` funciona como respaldo sin romper.
- Los 3 pagos atorados quedan resueltos.
- Los nuevos pagos se cierran solos sin intervención manual.

### Archivos a tocar
- `supabase/functions/create-checkout/index.ts` (causa raíz del `parameter_unknown` y `resource_missing`)
- `supabase/functions/verificar-pago/index.ts` (causa raíz del `estado_pago does not exist`)
- `supabase/functions/stripe-webhook/index.ts` (logging y robustez)
- `supabase/functions/stripe-reconciliar-pendientes/index.ts` (recuperación de los 3 pagos)

### Detalle técnico clave
La pista más fuerte es que los errores de Stripe ocurren en el momento de crear/consultar la sesión, no al recibir el webhook. Eso significa que el cobro probablemente sí se completó en Stripe, pero la integración local está fallando al manejar la respuesta. Por eso quedan registros como `cs_live_...` en `referencia` en lugar del `pi_...` esperado.

