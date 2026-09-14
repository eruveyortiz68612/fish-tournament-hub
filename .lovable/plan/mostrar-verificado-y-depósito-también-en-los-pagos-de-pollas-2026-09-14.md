# Mostrar "Verificado" y depósito también en los pagos de pollas

## Qué pasa hoy

Los tres cobros de pollas de Quimera **sí quedaron verificados contra Stripe** en la base de datos (verificado = sí, con su cargo y su estado de depósito "pendiente"). El problema es solo de presentación y de la sincronización:

- La tabla de Finanzas muestra las columnas "Verificado" y "Depósito" únicamente para renglones de tipo *inscripción*. Cualquier renglón de tipo *polla* sale con un guion, aunque esté verificado.
- La tarea que consulta a Stripe el estado del depósito también filtra solo inscripciones, así que las pollas se quedan en "pendiente" para siempre.

Además hay renglones de pollas de otros equipos (PEÑASCO, Great Escape) que se registraron a mano desde Finanzas y no traen datos de Stripe; esos deben verse como "Manual", no como error.

## Qué se va a hacer

1. **Columna Verificado**: quitar el filtro por tipo. Cualquier ingreso (inscripción o polla) con datos de Stripe muestra "✓ Verificado" o "Sin verificar"; sin datos de Stripe muestra "Manual".
2. **Columna Depósito**: misma regla — mostrar Depositado / En tránsito / Pendiente para cualquier ingreso con pago de Stripe.
3. **Sincronización de depósitos**: incluir los ingresos de tipo *polla* al consultar Stripe, usando el identificador del pago que ya se guarda en esos renglones, para que el estado pase de "Pendiente" a "Depositado" cuando Stripe libere el dinero.
4. **Exportación a Excel**: los campos de estado de depósito y verificación ya se exportan; sin cambios, solo quedarán llenos también para pollas.

## Detalle técnico

- `src/pages/Finanzas.tsx` (líneas ~1029-1054): eliminar la condición `ingreso.tipo !== "inscripcion"` en los dos bloques de badges; la señal pasa a ser únicamente `stripe_payment_intent_id || stripe_charge_id`.
- `supabase/functions/stripe-payout-sync/index.ts`: sustituir el filtro `.ilike("tipo","inscripcion")` por `.in("tipo", ["inscripcion","polla"])`; para renglones de polla la referencia ya es el `pi_*` (o está en `stripe_payment_intent_id`), así que se omite el JOIN a `inscripciones` para esos casos.
- Sin cambios de esquema ni de datos.
