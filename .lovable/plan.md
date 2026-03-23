

# Plan: Enviar email y WhatsApp al aprobar inscripción

## Problema actual
Cuando se aprueba una inscripción en `InscripcionesPendientes.tsx` (función `handleAprobar`), ya se llama a `enviar-confirmacion-inscripcion` para enviar el email. Sin embargo, no se envía notificación por WhatsApp. El usuario quiere que al aprobar se envíen ambos: email con recibo/QR + WhatsApp con la misma info.

## Cambios propuestos

### 1. Modificar `InscripcionesPendientes.tsx` — Agregar llamada a WhatsApp al aprobar
Después de la llamada existente a `enviar-confirmacion-inscripcion` (línea ~270), agregar una llamada a `enviar-whatsapp` con un mensaje que incluya:
- Confirmación de que la inscripción fue aprobada
- Nombre del equipo y torneo
- Link al recibo PDF con QR
- El número de teléfono se tomará del campo `contacto` del equipo

### 2. Modificar `enviar-whatsapp/index.ts` — Permitir llamadas sin autenticación de usuario
Actualmente la función exige un JWT de usuario con rol ADMIN/OPERACIONES. Para que funcione cuando se llama internamente tras aprobar, se necesita agregar soporte para llamadas con service role key (sin requerir usuario autenticado), manteniendo la seguridad.

Alternativa más simple: como la llamada se hace desde el frontend donde el admin ya está autenticado, la función ya debería funcionar. Solo hay que asegurar que el token del admin se pase correctamente.

### 3. Construir el mensaje de WhatsApp
El mensaje incluirá:
- Saludo y confirmación de aprobación
- Nombre del torneo y equipo
- Link directo al recibo PDF
- Instrucciones breves

## Detalle técnico

**Archivo: `src/components/finanzas/InscripcionesPendientes.tsx`**
- Después de la llamada a `enviar-confirmacion-inscripcion` (~línea 281), agregar bloque que envíe WhatsApp al `contacto` del equipo
- Usar `supabase.functions.invoke("enviar-whatsapp", { body: { to, message } })`
- El número `to` viene de `inscripcion.equipo.contacto`
- El mensaje incluye link al recibo PDF: `${SUPABASE_URL}/functions/v1/generar-recibo-pdf?id=${inscripcionId}`

**No se requieren cambios en la edge function `enviar-whatsapp`** porque el admin que aprueba ya está autenticado y tiene el rol necesario.

