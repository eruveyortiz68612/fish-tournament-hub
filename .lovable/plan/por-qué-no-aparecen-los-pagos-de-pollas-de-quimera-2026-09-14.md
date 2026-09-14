# Por qué no aparecen los pagos de pollas de Quimera

## Qué pasó (verificado)

Quimera sí pagó las tres compras de pollas con tarjeta el 14 de septiembre:

| Hora | Pollas | Cobro real |
|---|---|---|
| 17:31 | Mini + Media | $31,311.03 (incluye comisión sobre $30,000) |
| 17:34 | Mamastrosa | $41,746.83 (incluye comisión sobre $40,000) |
| 17:41 | Marlín C&R | $20,875.23 (incluye comisión sobre $20,000) |

Total cobrado: **$93,933.09** (pollas por $90,000 + comisiones).

En Finanzas solo hay **un** registro de ese día para Quimera: $20,875.23 etiquetado como "Inscripción - Quimera". Los otros dos cobros no existen en la app.

Causa: cada compra de pollas se registra usando el número de inscripción como referencia única, y todas se guardan como tipo "inscripción". Al ser la misma referencia, el segundo y tercer pago **sobrescribieron** al anterior en vez de crear su propio registro. Quedó solo el último. Además, el recibo en PDF dice "PAGADO" siempre, sin comprobar nada, por lo que el equipo recibió sus tres recibos correctamente aunque la app solo guardó uno.

## Qué haré

1. **Arreglar el registro de Quimera**: crear los dos ingresos faltantes (Mini+Media y Mamastrosa) con su cobro bruto, comisión y neto reales de Stripe, y re-etiquetar el registro existente como polla Marlín C&R en vez de "Inscripción". Resultado: Finanzas mostrará los $93,933.09 realmente cobrados.
2. **Revisar el resto de equipos**: comparar todos los cobros de tarjeta contra los ingresos registrados y listar cualquier otro pago de pollas perdido por la misma causa (para corregirlos igual).
3. **Evitar que se repita**: que cada compra de pollas se registre con su propia referencia (la del pago de Stripe) y con tipo "polla" indicando las pollas compradas, para que nunca se pisen entre sí.
4. **Recibo honesto**: el recibo de pollas dejará de decir "PAGADO" por defecto; solo lo dirá cuando el cobro esté confirmado, y mostrará el folio del pago.

Nota aparte: la inscripción de Quimera ($20,000 por transferencia, aprobada el 26/ago) sigue sin ingreso registrado. La puedo dar de alta en el mismo movimiento si confirmas que esa transferencia sí llegó a la cuenta.

## Detalles técnicos

- Los tres pagos son `pi_3UFdjDRtPVjPGUwK0NhluBb4`, `pi_3UFdlcRtPVjPGUwK1JNxVcci`, `pi_3UFdseRtPVjPGUwK0krvwEFU`, todos con `inscripcion_id=88459a05-639c-479b-abf7-209bc43a2a9a`, `type=polla_upgrade`.
- El colapso viene del `upsert` en `supabase/functions/stripe-webhook/index.ts` con `onConflict: "referencia,tipo"` usando `referencia = inscripcion_id` y `tipo = "inscripcion"` también para sesiones de upgrade.
- Corrección: en el webhook, detectar `metadata.type === "polla_upgrade"` y escribir `tipo: "polla"`, `referencia: payment_intent_id`, `origen: "Pollas <nombres> - <equipo>"`, sin tocar `estado_pago` de la inscripción ni el total con el monto del upgrade.
- `verificar-upgrade-pago` seguirá siendo idempotente para las filas de `inscripcion_pollas`; el ingreso lo sigue escribiendo el webhook.
- Backfill de Quimera vía migración/SQL puntual con los importes bruto/fee/neto leídos de los balance transactions de Stripe.
- `generar-recibo-pollas-pdf`: el estado del recibo saldrá de la verificación del pago, no de un texto fijo.
