# Registrar ingreso de inscripción de Quimera

## Contexto
El error de Stripe para pagos de pollas ya fue corregido. Los tres cobros con tarjeta de Quimera ya aparecen en Finanzas. El usuario confirmó que la transferencia de inscripción de Quimera por $20,000 del 26 de agosto sí llegó a la cuenta.

## Objetivo
Dar de alta en Finanzas el ingreso de $20,000 correspondiente a la inscripción del equipo Quimera.

## Pasos
1. Insertar un registro en la tabla `ingresos` con:
   - `torneo_id`: torneo de Marlin 2026
   - `tipo`: "inscripcion"
   - `monto`: 2000000 (centavos MXN)
   - `origen`: "Inscripción - Quimera"
   - `referencia`: folio de la inscripción `88459a05-639c-479b-abf7-209bc43a2a9a`
   - `pendiente_confirmacion`: false
   - `confirmado_at`: fecha/hora actual
2. Verificar que el ingreso aparezca en la vista de Finanzas y que el balance del torneo refleje los $20,000 adicionales.

## Notas técnicas
- Monto en centavos: 2000000.
- No se modifica la inscripción (`inscripciones.estado_pago` ya está PAGADO con ficha aprobada).
- No se tocan las 4 pollas activas de Quimera.
