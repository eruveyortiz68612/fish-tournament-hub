

## Plan: Crear el webhook de Stripe Live y dejar el sistema cerrando pagos solo

### Paso 1 — Crear el endpoint webhook en Stripe (modo Live)
Te guío en la pantalla que ya tienes abierta:

1. Confirmar arriba a la derecha que estás en modo **Live** (no en "Cambiar a entorno de prueba").
2. Click en **"+ Añade un destino"**.
3. Seleccionar tipo: **Endpoint de webhook** (Webhook endpoint).
4. **URL del endpoint** (pegar exactamente esto):
   `https://bckylcmrcnejpnqezcwr.supabase.co/functions/v1/stripe-webhook`
5. **Eventos a escuchar** (seleccionar estos tres):
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `payment_intent.succeeded`
6. Crear el endpoint.

### Paso 2 — Copiar el Signing Secret y guardarlo en el backend
Una vez creado, Stripe muestra un **Signing secret** que empieza con `whsec_...`. Hay que copiarlo y reemplazar el valor actual de `STRIPE_WEBHOOK_SECRET` en el backend mediante el formulario seguro.

Esto es lo que permite que el backend valide que la petición realmente viene de Stripe.

### Paso 3 — Disparar un evento de prueba desde Stripe
Dentro del endpoint recién creado, usar el botón **"Enviar evento de prueba"** con `checkout.session.completed`. Esto sirve para confirmar:
- que la URL responde 200,
- que la firma valida correctamente,
- que aparecen logs reales del webhook.

Si Stripe reporta error, el código exacto (401, 400, 404) cierra el diagnóstico de inmediato.

### Paso 4 — Reconciliar los pagos colgados
Una vez confirmado que el webhook funciona, ejecutar `stripe-reconciliar-pendientes` para:
- marcar como `PAGADO` los pagos cobrados que quedaron pendientes (`adri.avina.ruz@gmail.com`, `julito7981@gmail.com`, etc.),
- crear los `ingresos` faltantes,
- normalizar las `referencia` que quedaron como `cs_live_...` a su `pi_...` correspondiente.

### Paso 5 — Validación punta a punta con un cobro real controlado
Hacer una compra de prueba con monto bajo en producción para verificar:
- el webhook recibe el POST,
- la inscripción cambia sola a `PAGADO`,
- la `referencia` queda en formato `pi_...`,
- el `ingreso` se crea automáticamente,
- todo funciona aunque el usuario cierre el navegador.

### Paso 6 — Limpieza de secretos duplicados
Revisar si el secreto `Stripe_secret_live` sigue siendo necesario o si se puede eliminar para evitar confusión futura entre `STRIPE_SECRET_KEY` y `Stripe_secret_live`.

## Lo que necesito de ti durante la implementación

1. Crear el endpoint en Stripe (Paso 1) — yo te guío click por click.
2. Pegar el `whsec_...` en el formulario seguro cuando te lo abra (Paso 2).
3. Confirmar cuando hayas mandado el evento de prueba (Paso 3) para revisar logs.

No tienes que tocar código en ningún momento.

## Resultado esperado

- Pagos Stripe se cierran solos vía webhook, sin depender del navegador del usuario.
- `inscripciones.referencia` queda normalizada en `pi_...`.
- Los pagos atrasados se reconcilian automáticamente.
- Cualquier falla futura queda registrada en logs claros.

## Detalles técnicos

- **URL exacta del webhook**: `https://bckylcmrcnejpnqezcwr.supabase.co/functions/v1/stripe-webhook`
- **Healthcheck ya verificado**: el endpoint responde 200 a GET.
- **Código ya preparado**: `stripe-webhook/index.ts` ya tiene logging robusto, validación de firma, idempotencia y normalización de referencia.
- **Fallback ya preparado**: `verificar-pago` sigue funcionando como respaldo si el usuario regresa al success page.
- **Reconciliación ya preparada**: `stripe-reconciliar-pendientes` ya cubre los casos históricos colgados.
- **Causa raíz confirmada**: ausencia total del endpoint webhook en Stripe Live (no es bug de código).

