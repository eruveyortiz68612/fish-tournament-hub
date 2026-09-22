# Auditoría completa de los pagos con tarjeta (Stripe)

## Respuestas a tus preguntas (verificadas contra Stripe y la base)

**1. ¿El dinero que aparece en Finanzas es calculado o el real de Stripe?**
Es el **real de Stripe, ya sin comisión**: lo que efectivamente cae al banco. Ejemplo Alecrin: cobro $18,266.28, comisión $766.28, depósito $17,500.00.

**2. ¿Por qué unos aparecen con menos de $17,500?**
Porque a todos se les cobró lo mismo ($18,266.28), pero la comisión no fue igual:

| Equipo | Cobro en tarjeta | Comisión | Cae al banco |
|---|---|---|---|
| Alecrin, POCOLOCO, Bobby's Life | $18,266.28 | $766.28 | $17,500.00 |
| Great Escape, Lucky charms | $18,266.28 | $872.23 | $17,394.05 |

La diferencia es el tipo de tarjeta (American Express / internacional cobra más comisión). No es un error de la app.

**3. ¿Todos pagaron en la madrugadora?**
Sí. La tarifa madrugadora de $17,500 corrió del 14 de agosto al 31 de agosto, y los cinco cobros son del 25 de agosto al 31 de agosto (Alecrin entró el 31 a las 23:59).

**4. ¿Nadie pagó pollas por Stripe? ¿No hay más pagos?**
**Sí hay más cobros en Stripe que no están en Finanzas.** Encontré al menos tres cobros reales del 17 y 18 de septiembre que no tienen ningún registro en el reporte:

- $41,746.83 (Visa, 18 sep)
- $10,439.44 (American Express, 18 sep)
- $10,439.44 (17 sep)

Por el monto parecen compras de **pollas adicionales con tarjeta** cuyo registro en Finanzas nunca se generó. Con las herramientas que tengo desde aquí, Stripe me oculta el dato de a qué equipo pertenece cada cobro, así que hay que leerlos desde el servidor para identificarlos.

## Qué se va a hacer

1. **Auditoría desde el servidor**: una revisión que lea **todos** los cobros de Stripe del torneo, con el equipo al que corresponde cada uno, y los compare contra lo registrado en Finanzas. El resultado es un reporte: cobrado bruto, comisiones, neto, depositado al banco, y la lista de cobros que faltan por registrar.
2. **Pantalla de resultados** en el panel de Administración (junto al de reconciliación), con un botón "Auditar pagos con tarjeta" y la tabla de faltantes.
3. **Registrar los faltantes**: una vez identificados equipo y concepto, se dan de alta en Finanzas con su monto neto real, sin duplicar lo ya registrado.
4. **Cerrar la fuga**: revisar por qué esos cobros no quedaron registrados (webhook de pollas adicionales) y corregirlo para que no vuelva a pasar.

## Detalle técnico

- Nueva edge function `stripe-auditoria-pagos` (solo lectura; ADMIN/FINANZAS): pagina `stripe.charges.list` con `expand: ["data.balance_transaction", "data.payment_intent"]` desde una fecha configurable, lee `metadata.inscripcion_id` / `metadata.type` de la sesión o del PI, y cruza contra `ingresos` por `stripe_payment_intent_id` y por `referencia`. Devuelve totales (bruto, fee, neto, por estado de payout) y arreglo `faltantes` con charge id, fecha, monto, equipo/inscripción detectada y motivo.
- `src/components/admin/StripeReconcilePanel.tsx`: nueva sección con botón y tabla de resultados (sin escrituras).
- Registro de faltantes: se hará con datos reales tras la auditoría (upsert en `ingresos` con `onConflict: referencia,tipo`, `referencia` = `pi_*` para compras de pollas).
- Revisión de `supabase/functions/stripe-webhook/index.ts` (rama `polla_upgrade`) y de los logs de esa función alrededor del 17-18 de septiembre para hallar la causa.
