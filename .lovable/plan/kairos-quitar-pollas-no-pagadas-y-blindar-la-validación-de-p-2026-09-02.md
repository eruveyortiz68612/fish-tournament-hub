# KAIROS: quitar pollas no pagadas y blindar la validación de pollas

## Contexto confirmado

- KAIROS tiene una sola inscripción (`276c2b6d…`), método transferencia, marcada PAGADO el 01-sep 04:24.
- Sus 5 pollas ($100,000 en total: Mini $10,000, Especies Varias $10,000, C&R $20,000, Media $20,000, Mamastrosa $40,000) se crearon como `activa` al momento del alta, sin comprobante propio.
- El total de la inscripción quedó en $117,500 y el ingreso registrado también en $117,500, aunque solo está sustentada la inscripción de $17,500.
- Causa: error humano al aprobar. El sistema, además, crea las pollas de la inscripción directamente como `activa`, sin pasar por revisión.

## Parte 1 — Limpieza de KAIROS

1. Eliminar los 5 registros de pollas de la inscripción de KAIROS (quedan fuera de todas las pollas y de sus leaderboards).
2. Ajustar el total de la inscripción de $117,500 a $17,500.
3. Ajustar el ingreso “Inscripción - KAIROS” de $117,500 a $17,500, para que Finanzas cuadre con lo realmente recibido.
4. La inscripción sigue PAGADO: el equipo continúa inscrito al torneo, solo pierde las pollas.

Si más adelante KAIROS paga las pollas, puede agregarlas desde “Mejorar pollas” (transferencia con comprobante, o tarjeta), y entonces sí pasan por validación.

## Parte 2 — Que ninguna polla se dé por válida sin pago verificado

Regla objetivo: una polla solo queda `activa` cuando Finanzas aprobó el comprobante o Stripe confirmó el cobro.

1. **Alta con transferencia**: las pollas seleccionadas durante la inscripción se crean como `pendiente_revision`, no `activa`.
2. **Aprobación en Finanzas**: al aprobar la inscripción, sus pollas pasan a `activa` en la misma operación (mismo comprobante, no se pide doble revisión). Al rechazar la inscripción, sus pollas se marcan rechazadas.
3. **Pago con tarjeta**: `verificar-pago` activa las pollas de la inscripción solo cuando Stripe reporta `paid`. Igual en el webhook de Stripe si aplica.
4. **Bandeja de Finanzas**: la ficha de la inscripción muestra el desglose “Inscripción + pollas = total” y las pollas incluidas, para que quien aprueba vea exactamente qué monto debe respaldar el comprobante.
5. **Saneamiento de datos existentes**: revisar el resto de equipos con pollas `activa` cuya inscripción no esté PAGADO y dejarlas en `pendiente_revision`. Se listan antes de tocarlas para tu confirmación.
6. **Alta manual por Finanzas** (`AgregarPollaManualDialog`) se mantiene como está: es una acción explícita de staff.

## Detalle técnico

- Datos KAIROS: `DELETE FROM inscripcion_pollas WHERE inscripcion_id='276c2b6d…'`; `UPDATE inscripciones SET total=1750000`; `UPDATE ingresos SET monto=1750000 WHERE referencia='276c2b6d…'`.
- `src/pages/Inscripcion.tsx` (~línea 598): insertar pollas con `estado: 'pendiente_revision'` en el flujo de transferencia.
- `src/components/finanzas/InscripcionesPendientes.tsx`: en `handleAprobar` activar las pollas de esa inscripción; en `handleRechazar` marcarlas rechazadas; mantener la bandeja de “pollas pendientes” solo para las que traen comprobante propio.
- `supabase/functions/verificar-pago/index.ts`: tras confirmar `payment_status === 'paid'`, activar `inscripcion_pollas` de la inscripción.
- Consulta previa de saneamiento sobre `inscripcion_pollas` unida a `inscripciones.estado_pago`.
