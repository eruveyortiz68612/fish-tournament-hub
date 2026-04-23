

## Objetivo

Limpiar la inscripción fantasma de Julio Lara y notificar al equipo por correo (no WhatsApp) para que reintente el pago real.

## Acciones

### 1. Migración SQL — revertir el pago fantasma
- `inscripciones` id `e203799f-342a-4cdc-bda6-9f0841670301` → `estado_pago='PENDIENTE_PAGO'`, `referencia=NULL`.
- `participantes` del equipo `1a2d55c7-d01d-42a8-b7a1-e621ec84e2d9` → `estado_pago='PENDIENTE'` (el trigger `sync_participantes_pago` no revierte hacia atrás, hay que hacerlo a mano).
- `DELETE FROM ingresos WHERE id='dfa6a600-1de9-42c9-8100-95ad373a1dca'` (ingreso fantasma de $1,308.11).
- `INSERT INTO audit_log` con `accion='REVERTIR_PAGO_FANTASMA'`, detalles del PI compartido y razón.
- `INSERT INTO notificaciones` para el equipo de Julio Lara avisando que su pago no se completó y debe reintentar.

### 2. Auditoría de duplicados (parte del mismo SQL, solo SELECT)
Verificar que no haya más PIs compartidos:
```sql
SELECT referencia, COUNT(*) 
FROM inscripciones 
WHERE referencia LIKE 'pi_%' 
GROUP BY referencia HAVING COUNT(*) > 1;
```
Si aparecen más casos, los reporto y aplico el mismo procedimiento (mantener la más antigua como real).

### 3. Notificación por correo (NO WhatsApp)
- Usar el sistema de correos de Lovable con `send-transactional-email` si ya está scaffolded, o `enviar-confirmacion-inscripcion` como referencia de patrón Resend ya existente en el proyecto.
- Verificar primero qué infraestructura de email está activa (`enviar-confirmacion-inscripcion` ya usa Resend, así que reutilizo ese patrón para no scaffoldear nada nuevo).
- Crear edge function corta `notificar-pago-no-completado` o invocar el patrón existente con un mensaje:
  - Asunto: "Tu pago no se completó - Reintenta tu inscripción"
  - Cuerpo: explicar que el cobro de Stripe no se procesó correctamente, que pueden reintentar desde la app en la sección "Inscripción Pendiente", y dejar el contacto de soporte.
- Destinatario: email del responsable del equipo `1a2d55c7-d01d-42a8-b7a1-e621ec84e2d9` (julito7981@gmail.com según los datos previos, se confirma con SELECT).

### 4. Verificación final
Después de aplicar:
- Confirmar `SELECT COUNT(*) FROM inscripciones WHERE estado_pago='PAGADO' AND metodo_pago='stripe' AND created_at::date = today` = **4** (cuadre con Stripe).
- Confirmar que el ingreso fantasma ya no existe.
- Confirmar que se envió el correo (revisar logs de la función).

## Archivos a tocar

- Nueva migración SQL (revertir + audit + notificación interna).
- Reutilizar función existente de email (Resend ya configurado vía `enviar-confirmacion-inscripcion`); si requiere adaptarse, crear pequeña función `notificar-pago-no-completado` siguiendo el mismo patrón.
- Sin cambios en UI ni en flujo de Stripe (ya quedó arreglado en el paso anterior).

## Por qué correo y no WhatsApp

Confirmado: el flujo de WhatsApp depende de Twilio Content Templates aprobados y ha tenido problemas recientes. El proyecto ya tiene Resend configurado y la función `enviar-confirmacion-inscripcion` funciona en producción. Voy directo a correo para asegurar entrega.

## Resultado esperado

- App reporta 4 pagos Stripe hoy = Stripe reporta 4 PIs hoy. Cuadre exacto.
- Julio Lara recibe correo con instrucciones para reintentar.
- Inscripción de Julio queda como PENDIENTE_PAGO y puede pagar desde `/inscripcion/pendiente`.
- Sin pérdida monetaria, sin doble cobro.

