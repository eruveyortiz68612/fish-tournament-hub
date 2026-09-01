# Análisis: inscripción del equipo KAIROS

## Qué pasó realmente (datos verificados)

KAIROS hizo **una sola inscripción y un solo pago**, no dos.

- Inscripción `276c2b6d…`, torneo Marlín, método **transferencia**, total **$117,500 MXN**
  - Creada: 01-sep-2026 04:01:13
  - Aprobada por Finanzas: 01-sep-2026 04:24:54 (WhatsApp de aprobación enviado 04:24:57)
- Las **5 pollas** se crearon a las 04:01:14, en el mismo segundo del alta, dentro de la misma inscripción:
  - Marlín Azul Mini $10,000 · Especies Varias $10,000 · Polla Marlín C&R $20,000 · Marlín Azul Media $20,000 · Marlín Azul Mamastrosa $40,000 = **$100,000**
  - $17,500 de inscripción + $100,000 de pollas = **$117,500**, que es exactamente el total cobrado.
- Ingresos registrados: **un solo registro** de $117,500 (“Inscripción - KAIROS”), generado al aprobar. No hay un segundo ingreso ni un segundo comprobante.
- Comprobante: uno solo (`ficha_url`, imagen subida por el equipo).

## Por qué las pollas “no pasaron por revisión”

Son dos rutas distintas en el sistema:

1. **Pollas elegidas durante la inscripción** (caso KAIROS): se insertan junto con la inscripción y la columna `estado` toma su valor por defecto `activa`. Nunca entran a la bandeja de “Pollas pendientes”, porque esa bandeja filtra por `estado = 'pendiente_revision'`. La revisión se hace una sola vez, sobre el comprobante único de la inscripción completa.
2. **Pollas agregadas después** (“Mejorar pollas” con transferencia): se insertan con `estado = 'pendiente_revision'` y su propio comprobante, y sí aparecen en la bandeja de Finanzas.

Conclusión: no hubo doble cobro ni un pago que se saltara el control. Lo que ocurrió es que las pollas de KAIROS iban incluidas en el mismo comprobante de $117,500 que Finanzas ya revisó y aprobó, así que se activaron con esa aprobación. La percepción de “dos transacciones” viene de que la app muestra pollas activas sin un rastro visible de quién/cuándo las aprobó.

## Riesgo real detectado

Las pollas de la ruta 1 quedan `activa` **desde el momento del alta**, antes de que Finanzas apruebe. Si la inscripción se rechaza o nunca se paga, las pollas siguen marcadas como activas en la base de datos. Hoy las pantallas de pollas filtran por `estado_pago = 'PAGADO'` de la inscripción, así que no se ven, pero el dato queda inconsistente.

## Propuesta de corrección

1. **Insertar las pollas de la inscripción como `pendiente_revision`** (transferencia) en lugar de `activa`.
2. **Al aprobar la inscripción en Finanzas**, activar automáticamente todas sus pollas `pendiente_revision` en la misma operación (sin pedir revisión por separado: el comprobante es el mismo). Al rechazar, marcarlas rechazadas.
3. **Pago con Stripe**: activar las pollas cuando `verificar-pago` confirma el cobro.
4. **Excluir de la bandeja “Pollas pendientes”** las pollas sin comprobante propio (las de la inscripción), para que Finanzas no vea trabajo duplicado.
5. **Trazabilidad en la ficha de la inscripción**: mostrar el desglose “Inscripción $17,500 + Pollas $100,000 = $117,500” y una etiqueta “Aprobadas junto con la inscripción”, para que no parezca un cobro fantasma.
6. **Normalizar datos existentes**: dejar `activa` solo donde la inscripción está PAGADO; el resto pasa a `pendiente_revision`.

## Detalle técnico

- `src/pages/Inscripcion.tsx` (~línea 598): insertar con `estado: 'pendiente_revision'` cuando el método es transferencia.
- `src/components/finanzas/InscripcionesPendientes.tsx`: en `handleAprobar`, `update inscripcion_pollas set estado='activa' where inscripcion_id=…`; en `handleRechazar`, marcarlas rechazadas. En `fetchPollasPendientes`, añadir filtro `comprobante_url not null`.
- `supabase/functions/verificar-pago/index.ts`: activar pollas al confirmar el pago Stripe.
- Migración de saneamiento sobre `inscripcion_pollas` según el `estado_pago` de su inscripción.
- Sin cambios en montos, ingresos ni en los datos de KAIROS: su caso ya es correcto.
