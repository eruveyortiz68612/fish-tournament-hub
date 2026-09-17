# Pollas de La bonita que no llegan a Finanzas

## Qué encontré (verificado en la base y en Stripe)

- La bonita tiene su inscripción **pagada** por transferencia ($20,000) y su ingreso registrado el 16 de septiembre.
- **No existe ninguna polla registrada** para La bonita: ni activa, ni pendiente de revisión. Por eso Finanzas no ve nada; no es que Finanzas no las procese, es que nunca se guardaron.
- No hay ningún cobro de pollas de La bonita en Stripe; sus únicos intentos con tarjeta son dos páginas de pago de la **inscripción** que quedaron sin pagar (luego pagó por transferencia).
- Otros equipos del mismo día sí quedaron bien: TUNAMIGOS y La soberana (activas) y BORN2RUN y Martina (pendientes de revisión, visibles en Finanzas).
- Riesgo de fondo confirmado en el código: cuando se pagan pollas **con tarjeta**, las pollas solo se dan de alta si el equipo regresa a la pantalla de confirmación. El aviso automático de Stripe registra el ingreso, pero no da de alta las pollas. Si el equipo cierra la app al terminar de pagar, el dinero entra y las pollas no aparecen.

## Qué haré

1. **Cerrar el hueco del pago con tarjeta**: que el aviso automático de Stripe dé de alta las pollas compradas (activas) en el momento del cobro, sin depender de que el equipo regrese a la app. Se hará de forma que no se dupliquen si la pantalla de confirmación también las registra.
2. **Rescatar compras ya cobradas sin pollas**: revisar todos los cobros de pollas con tarjeta y dar de alta las que falten, para que ningún equipo quede pagado pero sin pollas.
3. **Mensajes claros en el pago por transferencia**: hoy, si algo falla al guardar, solo sale "Error al enviar el comprobante". Se separarán los mensajes (archivo, sesión, guardado) para saber exactamente dónde falla y que el equipo no crea que quedó registrado cuando no fue así.
4. **Confirmar el caso de La bonita**: no tienen pollas ni cobro, así que hay que pedirles que vuelvan a entrar a "Mejorar o Agregar Pollas" y completen el pago. Si tienen un comprobante de transferencia por pollas que ya enviaron por WhatsApp, lo doy de alta yo mismo con el monto correcto y queda en Finanzas para su aprobación.

## Detalles técnicos

- `supabase/functions/stripe-webhook/index.ts`, rama `polla_upgrade`: además del ingreso, hacer `upsert` en `inscripcion_pollas` (`estado: "activa"`, `aporte` = monto de la polla) para los `polla_ids` del metadata, idempotente contra lo que inserta `verificar-upgrade-pago`, y actualizar el total de la inscripción una sola vez.
- `supabase/functions/verificar-upgrade-pago/index.ts`: mantener su lógica idempotente para no duplicar filas ni sumar el total dos veces.
- Backfill: comparar `ingresos` tipo `polla` con `stripe_payment_intent_id` contra `inscripcion_pollas` y crear las faltantes.
- `src/components/equipo/MejorarPollasModal.tsx` (`handleTransferenciaSubmit`): errores diferenciados de subida vs. inserción, y si falla la inserción, borrar los comprobantes recién subidos.
- Sin cambios de esquema.
