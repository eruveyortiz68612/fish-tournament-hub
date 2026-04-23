

## Re-diagnóstico antes de actuar

Tu confirmación cambia todo: Paco Ruiz NO metió tarjeta, pero su inscripción tiene `pi_3TP9tg…` que en Stripe aparece como `succeeded`. Eso es imposible salvo que ese PI venga de **otra sesión de checkout** (otra persona pagando) que se asoció erróneamente a Paco.

## Investigación (sin tocar datos)

### 1. Inspeccionar el PI de Paco a fondo
Traer del API de Stripe `pi_3TP9tgRtPVjPGUwK1bi3nlos` con todos sus campos:
- `latest_charge` → ver tarjeta usada (últimos 4, nombre del titular, email del recibo)
- `metadata` → ver qué `equipo_id` / `inscripcion_id` venía en los metadatos originales
- `customer` → si hay customer asociado, ver su email

Esto me dirá **quién pagó realmente con esa tarjeta**.

### 2. Comparar contra Mercado Pago / comprobantes
Pedirte: ¿tienes el comprobante de la persona que SÍ pagó esos $1,308.11 a las 00:13 del 23-abril? Probablemente es el mismo dueño que el comprobante de Julio (Mercado Pago, mismo monto). Podría ser **otro equipo más** que pagó y nunca quedó marcado.

### 3. Revisar logs de la edge function `verificar-pago` y `stripe-webhook` del 22-23 abr
Ver qué inscripción mandó a verificar ese PI y qué decisión tomó el sistema. Si encuentro el log de cuando se asoció `pi_3TP9tg…` a la inscripción de Paco, sabré exactamente qué bug lo causó.

### 4. Buscar inscripciones huérfanas
```sql
SELECT id, equipo_id, estado_pago, referencia, total, created_at
FROM inscripciones
WHERE created_at >= '2026-04-22'
  AND metodo_pago = 'stripe'
  AND estado_pago IN ('PENDIENTE_PAGO', 'EN_REVISION');
```
Para ver si hay otra inscripción del 22-23 abr que haya pagado real pero quedó pendiente — esa sería la dueña real de `pi_3TP9tg…`.

## Hipótesis a confirmar

Posibles escenarios para Paco:
- **A)** Otro equipo pagó (con tarjeta real), pero el flujo viejo del bug con `search_stripe_resources` asoció el PI a Paco por error de orden de creación. El equipo real que pagó quedó como PENDIENTE.
- **B)** Paco entró al checkout, dio click a "Pagar con Stripe", Stripe abrió la sesión, alguien más en otro dispositivo cerró la suya y el `cs_…` quedó "asignado" a Paco aunque la tarjeta fue de otro.
- **C)** Hay un PI duplicado/compartido más (igual que pasó con Julio↔Aldasoro) y aún no lo detecto.

## Lo que NO voy a hacer

- No revertir nada aún. Mi acción anterior puso a Julio en PENDIENTE incorrectamente y todavía no la he revertido.
- No mandar correo a nadie hasta tener el panorama completo.

## Próximo paso (requiere tu aprobación para tool calls)

Dame OK para:
1. **Fetch del PI de Paco con detalle completo** (`stripe.paymentIntents.retrieve` con expand de `latest_charge` y `customer`) para ver tarjeta, email del recibo y metadata.
2. **Leer logs de edge functions** `verificar-pago` y `stripe-webhook` del 22-23 abril.
3. **Query SQL** de inscripciones huérfanas (puedo ejecutarla yo, es read-only).

Con esos 3 datos te traigo el diagnóstico final y un plan de corrección **completo y correcto** (Julio + Aldasoro + Paco + posible 4° equipo afectado), en una sola migración.

¿Avanzo con la investigación?

