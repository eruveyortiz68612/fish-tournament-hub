

# Cuadre Stripe vs App — diagnóstico de pagos pendientes

## Qué voy a hacer

Comparar **uno por uno** los Payment Intents que aparecen en tu lista de Stripe contra el estado que tiene la app en la base de datos, y explicar qué pasó con cada caso (especialmente los que la app marca como `PENDIENTE_PAGO` aunque en Stripe sí hay cargo, y viceversa).

## Pasos del análisis

### 1. Extraer los datos de la app
Consultar en la base:
- Todas las inscripciones con `metodo_pago = 'stripe'` (últimos 30 días).
- Campos: `id`, `equipo` (nombre), `total`, `estado_pago`, `referencia`, `created_at`, `updated_at`.
- Cruce con `ingresos` por `referencia = inscripcion_id` para ver si quedó registrado el ingreso.

### 2. Extraer los datos de Stripe
Para cada Payment Intent / sesión de tu lista (los `pi_...` y `cs_...` visibles en la captura):
- Recuperar el objeto en Stripe (`fetch_stripe_resources`).
- Leer: `status`, `amount`, `created`, `metadata.inscripcion_id`, `latest_charge`.
- Si solo tengo `cs_...`, busco el Payment Intent asociado para confirmar el cobro real.

### 3. Construir el cuadre
Tabla comparativa con una fila por inscripción/intento de pago:

```text
| Equipo | App estado | App ref | Stripe PI | Stripe status | Monto Stripe | Monto App | Diagnóstico |
```

Categorías de diagnóstico que voy a marcar:
- **OK** — App PAGADO + Stripe succeeded + ingreso registrado.
- **Stripe cobró, app no se enteró** — Stripe succeeded pero app sigue PENDIENTE (caso típico: webhook no llegó y usuario no volvió al success).
- **App marca PAGADO pero sin Stripe** — registro inconsistente (raro pero hay que detectarlo).
- **Intento abandonado** — App PENDIENTE + Stripe `requires_payment_method` o sesión expirada → cliente nunca pagó, normal.
- **Cobro fallido** — Stripe `failed` / `canceled` → cliente intentó y le rechazaron tarjeta.
- **Sin referencia en app** — inscripción stripe sin `referencia` guardada → no se puede cruzar automáticamente, requiere búsqueda por monto/fecha/email.

### 4. Análisis específico de los 3 conocidos
Profundizar en:
- Marcelo / Jose Eduardo Aldasoro Said (`cs_live_b1AfiaG3...`)
- Julio Francisco Lara / Aureo Lara (`cs_live_b1laXFDT...`)
- Mía Uribesalgo (sin referencia, 13 abr)

Para cada uno: timeline de qué pasó (sesión creada → ¿pagó? → ¿webhook? → ¿success page?) y qué acción correctiva aplica (reconciliar automático vs revisión manual).

### 5. Conclusiones accionables
Al final del cuadre te entrego:
- **Lista de pagos a confirmar manualmente** (Stripe sí cobró, marcar PAGADO).
- **Lista de pagos a descartar** (cliente abandonó, dejar PENDIENTE o cancelar).
- **Lista de casos sin referencia** que necesitan que tú me confirmes a qué inscripción corresponden.
- **Confirmación de si tu lista de Stripe está completa** o si hay cobros que no veo desde la API (esto descarta el miedo de "no se están realizando los pagos").

## Lo que NO hago en este paso

- No modifico código.
- No marco nada como PAGADO automáticamente.
- No corro la reconciliación masiva todavía — primero el diagnóstico, luego decides qué se aplica.

## Qué necesito de ti

Confirmar que avance con el cuadre. El análisis se hace solo con tools de lectura (Stripe + DB), no toca nada.

## Resultado esperado

Un reporte claro tipo:

> "De los 14 Payment Intents de tu lista, 11 están OK, 2 son cobros reales que la app no registró (acción: reconciliar), y 1 es un intento abandonado (acción: ninguna). La app NO tiene cobros fantasma. Lo que estás viendo en Admin como 'sin confirmar' corresponde 100% al problema del webhook, no a fallas de Stripe."

