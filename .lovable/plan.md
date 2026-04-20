

## Plan: Validación automática del flujo Stripe (sin intervención manual)

### Lo que voy a hacer yo (todo automatizado, modo lectura)

**Paso 1 — Validación estática del código** (ya ejecutable, sin riesgo)

Reviso los 3 archivos críticos y confirmo que la lógica está correcta:

1. `src/pages/Inscripcion.tsx` — verificar:
   - `submittingRef.current = true` se setea al inicio y NO se libera tras abrir Stripe
   - `<PaymentProgressOverlay open={true}>` con z-index alto bloquea clicks
   - `navigate("/inscripcion-pendiente?...")` redirige tras éxito
2. `src/components/inscripcion/PaymentProgressOverlay.tsx` — confirmar `z-[100]` y cobertura `fixed inset-0`
3. `src/pages/InscripcionPendiente.tsx` — confirmar botón "Volver a abrir página de pago" reusa `inscripcionId`
4. `supabase/functions/create-checkout/index.ts` — confirmar `stripe.checkout.sessions.search({ query: "metadata['inscripcion_id']:'...' AND status:'open'" })` antes de crear

**Paso 2 — Validación con datos reales en Stripe** (solo lectura, sin crear nada)

Consulto Stripe directamente para verificar comportamiento:

- Buscar checkout sessions abiertas en Stripe para inscripciones recientes pendientes (incluyendo Mía Uribesalgo `2a8c8a03...`)
- Contar cuántas sessions abiertas existen por `inscripcion_id` — debería ser ≤1 si la idempotencia funciona
- Revisar el caso histórico de Alfonso (que clicó 4 veces antes del fix) y contar cuántas sessions duplicadas se generaron como prueba del bug previo

**Paso 3 — Test funcional automático del edge function** (sin afectar producción)

Invoco directamente la edge function `create-checkout` con la `inscripcion_id` de Mía Uribesalgo (que ya está pendiente, no genera cobro nuevo, solo crea/reusa session de Stripe):

- Llamada 1: capturar `sessionId` y campo `reused`
- Llamada 2 (segundos después): verificar que devuelve **el mismo `sessionId`** y `reused: true`
- Llamada 3: confirmar idempotencia consistente

Esto valida el punto (3) "reabrir el pago reutiliza la misma session" sin que tú hagas nada.

**Paso 4 — Revisión de logs reales del edge function**

Consulto los logs de `create-checkout` de las últimas inscripciones reales para ver si el `Reusing checkout session` log aparece cuando corresponde, validando comportamiento end-to-end con tráfico real.

**Paso 5 — Reporte final automático**

Te entrego un informe con:
- ✅/❌ por cada uno de los 3 puntos del checklist original
- Conteo real de sessions Stripe abiertas por inscripción reciente
- Resultado de las 3 invocaciones de prueba al edge function (con session IDs comparados)
- Si detecto bugs, te presento un nuevo plan corto con el fix antes de aplicarlo

### Lo que NO voy a hacer

- No crear inscripciones nuevas en producción
- No cobrar nada (las sessions de Stripe sin pago confirmado expiran solas en 24h)
- No tocar código en este paso (solo validación)
- No requerir clicks tuyos en el frontend — solo actúo vía edge function + lectura BD + lectura Stripe

### Lo que necesito de ti

Solo aprobar este plan. Yo ejecuto todo lo demás automáticamente y te entrego el reporte.

