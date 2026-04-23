
## Diagnóstico actual

Ya hay evidencia suficiente de que el problema principal sí está en el flujo del webhook:

- La función `stripe-webhook` existe y está habilitada para recibir llamadas públicas.
- El secreto `STRIPE_WEBHOOK_SECRET` sí está configurado.
- `create-checkout` guarda primero un `cs_live_...` en `inscripciones.referencia`.
- El sistema solo cambia eso a `pi_...`, marca `estado_pago = PAGADO` y crea el `ingreso` cuando corre:
  - `stripe-webhook`, o
  - el fallback `verificar-pago` cuando el usuario sí vuelve a la página de éxito.
- Revisé logs y no hay registros de ejecución de `stripe-webhook`. Eso apunta a que Stripe no está entregando eventos a ese endpoint live, o está apuntando a otra URL/otro entorno.

También detecté un detalle secundario:
- Hay pagos `PAGADO` con `referencia = cs_live_...`, lo que indica que algunos casos se cerraron por otra ruta (aprobación manual o flujo alterno) sin normalizar la referencia al `payment_intent`.

## Plan de corrección

### 1) Confirmar y corregir la configuración del webhook en Stripe
Verificar en Stripe que el endpoint live del webhook:
- exista,
- apunte a la URL correcta del backend,
- use el secreto de firma correcto,
- y tenga al menos el evento `checkout.session.completed`.

Si Stripe está enviando a otra URL, a test mode, o a un endpoint viejo, esa es la causa raíz del bloqueo.

### 2) Endurecer `stripe-webhook` para diagnóstico real
Actualizar la función para que deje trazabilidad clara en logs:
- registrar recepción del request,
- registrar `event.id`, `event.type`, `session.id`, `inscripcion_id`,
- registrar si la inscripción sí encontró match,
- registrar si el update afectó filas o no,
- registrar explícitamente errores de firma, metadata faltante y problemas de escritura.

Así, si vuelve a fallar, se verá exactamente dónde.

### 3) Hacer el webhook más tolerante e idempotente
Ajustar `stripe-webhook` para que:
- procese de forma segura eventos repetidos,
- no dependa de que `referencia` tenga cierto formato previo,
- conserve la lógica de `upsert` en `ingresos`,
- y normalice siempre `referencia` al `payment_intent` final cuando el pago quede confirmado.

### 4) Fortalecer el fallback de recuperación
Mantener `verificar-pago` como respaldo, pero asegurar que:
- siga funcionando si el webhook falla,
- no genere duplicados,
- y pueda completar correctamente pagos donde el usuario sí regresó al success URL.

Esto cubre el caso navegador abierto; el webhook cubre el caso navegador cerrado.

### 5) Corregir la inconsistencia histórica detectada
Agregar una rutina de reconciliación segura para:
- localizar inscripciones Stripe pendientes con cobro confirmado,
- marcarlas como `PAGADO`,
- crear su `ingreso` si falta,
- y normalizar la `referencia`.

También revisar registros `PAGADO` que todavía conservan `cs_live_...` para dejarlos consistentes.

### 6) Validación final
Probar el flujo completo con una compra real o controlada:
- crear checkout,
- confirmar pago,
- validar que llegue el webhook,
- verificar que `inscripciones` cambie a `PAGADO`,
- verificar que `referencia` quede en `pi_...`,
- verificar que exista el `ingreso`,
- y confirmar que el success page siga funcionando como respaldo.

## Resultado esperado

Después de esto, el sistema quedará así:

- si Stripe cobra, la inscripción se paga aunque el usuario cierre el navegador;
- ya no dependerá del regreso a la página de éxito;
- los pagos pendientes reales podrán reconciliarse;
- y cualquier nueva falla dejará evidencia clara en logs para diagnosticarla rápido.

## Detalles técnicos

Archivos implicados:
- `supabase/functions/stripe-webhook/index.ts`
- `supabase/functions/create-checkout/index.ts`
- `supabase/functions/verificar-pago/index.ts`
- `supabase/functions/stripe-reconciliar-pendientes/index.ts`
- posiblemente `src/components/admin/StripeReconcilePanel.tsx` para reforzar el flujo operativo

Hallazgos clave del código:
- `create-checkout` escribe `referencia = session.id`
- `stripe-webhook` debería convertirla a `payment_intent`
- `InscripcionSuccess` invoca `verificar-pago` como fallback
- no hay logs recientes de `stripe-webhook`, lo que hace más probable un problema de entrega/configuración que un error interno recurrente del código

## Implementación concreta al aprobar

1. Revisar y corregir la integración live del webhook.
2. Mejorar `stripe-webhook` con logging y manejo más robusto.
3. Normalizar referencias y reconciliar pendientes afectados.
4. Validar punta a punta con un pago de prueba/controlado.
