

# Plan: Corregir notificaciones WhatsApp y Email al aprobar inscripción

## Problemas detectados

1. **WhatsApp — Número sin código de país**: El contacto `2295296064` se envía sin prefijo `+52`. Twilio requiere formato E.164 (ej: `+522295296064`).
2. **WhatsApp — Sandbox Twilio**: En modo sandbox, cada destinatario debe enviar primero "join \<código\>" al número de Twilio. Sin esto, el mensaje no llega.
3. **Email — Resend sin dominio verificado**: Resend solo permite enviar a `eruveyortiz68612@gmail.com` (la cuenta del propietario). Para enviar a participantes, se necesita verificar un dominio propio en Resend, O migrar a la infraestructura de email integrada de Lovable.

## Cambios propuestos

### 1. Corregir formato de teléfono en `enviar-whatsapp/index.ts`
- Agregar lógica para normalizar números mexicanos: si el número tiene 10 dígitos sin código de país, agregar automáticamente `+52`.
- Esto asegura que números como `2295296064` se conviertan a `+522295296064`.

### 2. Corregir formato de teléfono en el frontend (`InscripcionesPendientes.tsx`)
- Antes de enviar al edge function, normalizar el contacto del equipo agregando `+52` si no tiene código de país.

### 3. Email — Migrar a Lovable Email (recomendado)
- La función `enviar-confirmacion-inscripcion` usa Resend con `onboarding@resend.dev` (dominio de prueba). Esto NUNCA enviará a destinatarios externos sin verificar un dominio propio.
- **Opción A (recomendada)**: Configurar un dominio de email en Lovable Cloud para enviar desde tu propio dominio sin depender de Resend.
- **Opción B**: Verificar un dominio propio en Resend y actualizar el `from` en la edge function.

### 4. Nota sobre Twilio Sandbox
- Mientras Twilio esté en modo sandbox, los destinatarios deben unirse manualmente enviando un mensaje al número de Twilio.
- Para producción, se necesita aprobar el número de WhatsApp en Twilio (WhatsApp Business API).

## Detalle técnico

**`supabase/functions/enviar-whatsapp/index.ts`** — Agregar normalización de teléfono:
```
// Después de limpiar el número (línea ~89):
// Si tiene 10 dígitos y no tiene código de país, agregar +52 (México)
if (/^\d{10}$/.test(cleanedPhone)) {
  cleanedPhone = '+52' + cleanedPhone;
}
```

**`src/components/finanzas/InscripcionesPendientes.tsx`** — Normalizar antes de enviar:
- Agregar función helper para formatear teléfono con código de país MX.

**Email** — Depende de la decisión del usuario sobre qué infraestructura usar.

