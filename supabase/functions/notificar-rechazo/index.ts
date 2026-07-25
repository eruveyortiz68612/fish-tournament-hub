import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getAuthContext } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface NotificacionRechazoRequest {
  tipo: 'captura' | 'inscripcion' | 'polla';
  equipoNombre: string;
  equipoContacto: string; // Phone number
  equipoEmail: string;
  motivo: string;
  detalles?: string; // Additional details like polla name, species, etc.
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const auth = await getAuthContext(req, ["ADMIN", "JUEZ", "OPERACIONES"]);
    if (!auth.userId || !auth.isStaff) {
      return new Response(
        JSON.stringify({ error: "No autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { tipo, equipoNombre, equipoContacto, equipoEmail, motivo, detalles }: NotificacionRechazoRequest = await req.json();

    console.log(`Notificación de rechazo: ${tipo} para equipo ${equipoNombre}`);


    // Validate required fields
    if (!tipo || !equipoNombre || !motivo) {
      return new Response(
        JSON.stringify({ error: 'Se requiere tipo, equipoNombre y motivo' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build the message based on rejection type
    let mensaje = '';
    const tipoLabels = {
      captura: 'Captura',
      inscripcion: 'Inscripción',
      polla: 'Polla'
    };

    mensaje = `🚫 *${tipoLabels[tipo]} Rechazada*\n\n`;
    mensaje += `Hola equipo *${equipoNombre}*,\n\n`;
    mensaje += `Lamentamos informarte que tu ${tipoLabels[tipo].toLowerCase()} ha sido rechazada.\n\n`;
    
    if (detalles) {
      mensaje += `📋 *Detalle:* ${detalles}\n`;
    }
    
    mensaje += `❌ *Motivo del rechazo:*\n${motivo}\n\n`;
    mensaje += `Si tienes dudas, por favor contacta a los organizadores del torneo.\n\n`;
    mensaje += `_Fish Tournament Hub_`;

    let notificationSent = false;
    let notificationMethod = '';
    const errors: string[] = [];

    // Try WhatsApp first if phone is provided
    if (equipoContacto && equipoContacto.trim()) {
      const accountSid = Deno.env.get('TWILIO_ACCOUNT_SID');
      const authToken = Deno.env.get('TWILIO_AUTH_TOKEN');
      const fromNumber = Deno.env.get('TWILIO_WHATSAPP_FROM');

      if (accountSid && authToken && fromNumber) {
        try {
          // Clean and format phone number
          let phoneNumber = equipoContacto.replace(/\s|-/g, '');
          if (!phoneNumber.startsWith('+')) {
            // Assume Mexico if no country code
            phoneNumber = '+52' + phoneNumber;
          }
          
          const whatsappTo = `whatsapp:${phoneNumber}`;
          const whatsappFrom = fromNumber.startsWith('whatsapp:') ? fromNumber : `whatsapp:${fromNumber}`;

          console.log(`Attempting WhatsApp to ${whatsappTo}`);

          const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
          const response = await fetch(twilioUrl, {
            method: 'POST',
            headers: {
              'Authorization': 'Basic ' + btoa(`${accountSid}:${authToken}`),
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
              To: whatsappTo,
              From: whatsappFrom,
              Body: mensaje,
            }),
          });

          const result = await response.json();

          if (response.ok) {
            console.log('WhatsApp sent successfully:', result.sid);
            notificationSent = true;
            notificationMethod = 'whatsapp';
          } else {
            console.error('Twilio WhatsApp error:', result);
            errors.push(`WhatsApp: ${result.message || 'Error desconocido'}`);
          }
        } catch (whatsappError) {
          console.error('Error sending WhatsApp:', whatsappError);
          errors.push(`WhatsApp: ${whatsappError instanceof Error ? whatsappError.message : 'Error desconocido'}`);
        }
      } else {
        console.log('Twilio credentials not configured, skipping WhatsApp');
        errors.push('WhatsApp: Credenciales de Twilio no configuradas');
      }
    }

    // Try email as fallback or additional notification
    if (equipoEmail && equipoEmail.trim()) {
      const resendApiKey = Deno.env.get('RESEND_API_KEY');
      
      if (resendApiKey) {
        try {
          console.log(`Attempting email to ${equipoEmail}`);
          
          // Convert WhatsApp formatting to HTML
          let htmlMessage = mensaje
            .replace(/\*([^*]+)\*/g, '<strong>$1</strong>')
            .replace(/_([^_]+)_/g, '<em>$1</em>')
            .replace(/\n/g, '<br>');

          const emailResponse = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: 'Fish Tournament Hub <onboarding@resend.dev>',
              to: [equipoEmail],
              subject: `${tipoLabels[tipo]} Rechazada - Fish Tournament Hub`,
              html: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                  <div style="background: #dc2626; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                    <h1 style="margin: 0;">🚫 ${tipoLabels[tipo]} Rechazada</h1>
                  </div>
                  <div style="background: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
                    <p>Hola equipo <strong>${equipoNombre}</strong>,</p>
                    <p>Lamentamos informarte que tu ${tipoLabels[tipo].toLowerCase()} ha sido rechazada.</p>
                    ${detalles ? `<p><strong>Detalle:</strong> ${detalles}</p>` : ''}
                    <div style="background: #fef2f2; border-left: 4px solid #dc2626; padding: 15px; margin: 20px 0;">
                      <p style="margin: 0;"><strong>Motivo del rechazo:</strong></p>
                      <p style="margin: 10px 0 0 0;">${motivo}</p>
                    </div>
                    <p>Si tienes dudas, por favor contacta a los organizadores del torneo.</p>
                    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
                    <p style="color: #6b7280; font-size: 14px;">Fish Tournament Hub</p>
                  </div>
                </div>
              `,
            }),
          });

          const emailResult = await emailResponse.json();

          if (emailResponse.ok) {
            console.log('Email sent successfully:', emailResult.id);
            notificationSent = true;
            notificationMethod = notificationMethod ? `${notificationMethod}, email` : 'email';
          } else {
            console.error('Resend email error:', emailResult);
            errors.push(`Email: ${emailResult.message || 'Error desconocido'}`);
          }
        } catch (emailError) {
          console.error('Error sending email:', emailError);
          errors.push(`Email: ${emailError instanceof Error ? emailError.message : 'Error desconocido'}`);
        }
      } else {
        console.log('Resend API key not configured, skipping email');
        errors.push('Email: API key de Resend no configurada');
      }
    }

    // Log to audit
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (serviceRoleKey) {
      const serviceClient = createClient(supabaseUrl, serviceRoleKey);
      await serviceClient.from('audit_log').insert({
        accion: 'NOTIFICAR_RECHAZO',
        entidad: tipo,
        entidad_id: equipoNombre,
        detalles_json: {
          tipo,
          equipo: equipoNombre,
          motivo: motivo.substring(0, 100),
          notificacion_enviada: notificationSent,
          metodo: notificationMethod,
          errores: errors
        }
      });
    }

    if (!notificationSent) {
      console.log('No notification sent. Errors:', errors);
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: 'No se pudo enviar la notificación',
          errors 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Notificación enviada por ${notificationMethod}`,
        method: notificationMethod
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error in notificar-rechazo:', error);
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
