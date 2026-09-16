# Corregir definitivamente el comprobante de La Bonita

## Diagnóstico confirmado

- La inscripción de **La Bonita** sigue como pago con tarjeta pendiente y todavía no tiene comprobante asociado.
- El nombre nuevo del archivo ya cumple la regla de almacenamiento.
- El fallo ocurre en el paso siguiente: la pantalla intenta cambiar directamente la inscripción de `PENDIENTE_PAGO` a `EN_REVISION`, pero la regla de seguridad vigente impide que un participante cambie por sí mismo el estado del pago.
- El mensaje actual atribuye todo el proceso a la subida, por lo que no permite distinguir que el archivo pudo haberse guardado antes de fallar la actualización.

## Cambios

1. Crear una operación segura para cambiar una inscripción pendiente de tarjeta a transferencia.
   - Solo podrá usarla un integrante del equipo dueño de la inscripción.
   - Solo aceptará inscripciones que sigan pendientes de pago con tarjeta.
   - Cambiará el método a transferencia, el estado a revisión y guardará las rutas de los comprobantes.
   - Calculará en el servidor el total sin comisión de tarjeta, sin confiar en un monto enviado por el teléfono.

2. Actualizar la pantalla de cambio a transferencia.
   - Mantener la subida de hasta cinco comprobantes.
   - Después de subirlos, usar la nueva operación segura en lugar de modificar directamente la inscripción.
   - Mostrar mensajes separados y claros para fallos de archivo, sesión o actualización del pago.
   - Si falla el paso final, intentar retirar los archivos recién subidos para no dejar comprobantes huérfanos.

3. Validar el flujo completo.
   - Probar con una inscripción pendiente de tarjeta y un comprobante válido.
   - Confirmar que termina como transferencia en revisión, conserva el total sin comisión y Finanzas puede ver el comprobante.
   - Verificar que otro usuario no pueda cambiar una inscripción ajena y que una inscripción pagada no pueda retroceder de estado.

## Alcance

- El cambio aplica a cualquier equipo que necesite pasar una inscripción pendiente de tarjeta a transferencia.
- No se modificará manualmente el estado actual de La Bonita durante la prueba ni se tocarán pagos confirmados.
