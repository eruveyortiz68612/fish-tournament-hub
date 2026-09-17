# Pollas de La bonita por transferencia que no llegan a Finanzas

## Qué encontré (verificado en la base de datos)

- La bonita tiene su inscripción **pagada** por transferencia ($20,000), con su ingreso registrado el 16 de septiembre.
- **No existe ninguna polla suya en el sistema**: ni activa ni pendiente de revisión. Por eso Finanzas no ve nada; no es que Finanzas no las procese, es que el envío nunca se guardó.
- Otros equipos que enviaron pollas por transferencia ese mismo día sí quedaron registrados y aparecen en la bandeja de Finanzas (BORN2RUN y Martina pendientes; TUNAMIGOS y La soberana ya aprobadas). Es decir, la ruta de transferencia funciona, pero falló para este caso y no dejó rastro.
- Causa probable: al enviar el comprobante, si la subida del archivo o el guardado de las pollas falla, la pantalla muestra un único mensaje genérico ("Error al enviar el comprobante") y el equipo se queda creyendo que ya quedó. Además, si se suben los archivos y luego falla el guardado, los comprobantes quedan sueltos sin ninguna polla asociada.

## Qué haré

1. **Dar de alta las pollas de La bonita**: con el comprobante que ya enviaron, registro sus pollas como pendientes de revisión con el monto correcto, para que Finanzas las apruebe normalmente. Necesito que me digas qué pollas compraron y por cuánto (o me pases el comprobante).
2. **Que el envío por transferencia nunca falle en silencio**:
   - Mensajes separados y claros para: sesión caducada, problema con el archivo y problema al guardar las pollas.
   - Si falla el guardado después de subir los archivos, retirarlos para no dejar comprobantes huérfanos.
   - Confirmación explícita en pantalla solo cuando el registro realmente quedó guardado, con la lista de pollas enviadas.
3. **Revisar comprobantes huérfanos**: buscar archivos de comprobantes de pollas subidos que no tengan ninguna polla asociada, para detectar otros equipos en la misma situación y registrarlos.
4. **Aviso a Finanzas**: al enviar pollas por transferencia, generar la notificación correspondiente para que el equipo de Finanzas vea que hay algo por revisar y no dependa solo de refrescar la pantalla.

## Detalles técnicos

- `src/components/equipo/MejorarPollasModal.tsx` (`handleTransferenciaSubmit`): validar sesión antes de subir; try/catch separados para `storage.upload` y el `insert` en `inscripcion_pollas`; en caso de fallo del insert, `storage.remove(fileNames)`; mensajes de error específicos con el detalle real; registrar el error en consola con el id de inscripción.
- Alta manual de La bonita (inscripción `9df84fbe-97b5-4ab2-a46d-e9fbff4102c8`): filas en `inscripcion_pollas` con `estado='pendiente_revision'` y `comprobante_url` del archivo enviado, respetando la jerarquía Mini → Media → Mamastrosa.
- Auditoría de huérfanos: listar objetos del bucket `comprobantes` con prefijo `upgrade_` que no aparezcan en ningún `inscripcion_pollas.comprobante_url`.
- Sin cambios de esquema ni de Stripe.
