import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface WhatsAppRequest {
  to: string;
  message?: string; // Free-text (sandbox/session only)
  contentSid?: string; // Twilio Content Template SID (production)
  contentVariables?: Record<string, string>; // Template variables
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // 1. Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log('No authorization header provided');
      return new Response(
        JSON.stringify({ error: 'No autorizado: se requiere autenticación' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Initialize Supabase client with user's auth
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // 3. Verify the user's JWT and get claims
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      console.log('Invalid or expired token:', claimsError?.message);
      return new Response(
        JSON.stringify({ error: 'No autorizado: token inválido o expirado' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.claims.sub;
    console.log(`User ${userId} attempting to send WhatsApp message`);

    // 4. Check if user has ADMIN or OPERACIONES role
    const { data: roles, error: rolesError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .in('role', ['ADMIN', 'OPERACIONES']);

    if (rolesError) {
      console.error('Error checking user roles:', rolesError);
      return new Response(
        JSON.stringify({ error: 'Error verificando permisos' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!roles || roles.length === 0) {
      console.log(`User ${userId} does not have required role (ADMIN or OPERACIONES)`);
      return new Response(
        JSON.stringify({ error: 'Acceso denegado: solo administradores y operaciones pueden enviar mensajes de WhatsApp' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`User ${userId} has role: ${roles.map(r => r.role).join(', ')}`);

    // 5. Parse and validate request body
    const { to, message, contentSid, contentVariables }: WhatsAppRequest = await req.json();

    if (!to || (!message && !contentSid)) {
      return new Response(
        JSON.stringify({ error: 'Se requiere número de teléfono (to) y mensaje (message) o plantilla (contentSid)' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate and normalize phone number
    let cleanedPhone = to.replace(/\s|-/g, '').replace(/^whatsapp:/, '');
    
    // Auto-add +52 for 10-digit Mexican numbers
    if (/^\d{10}$/.test(cleanedPhone)) {
      cleanedPhone = '+52' + cleanedPhone;
      console.log(`Normalized phone number to: ${cleanedPhone}`);
    }
    // Add + if missing but has country code
    if (/^\d{12,15}$/.test(cleanedPhone) && !cleanedPhone.startsWith('+')) {
      cleanedPhone = '+' + cleanedPhone;
    }
    
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    if (!phoneRegex.test(cleanedPhone)) {
      return new Response(
        JSON.stringify({ error: 'Formato de número de teléfono inválido' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Sanitize message if provided
    let sanitizedMessage = '';
    if (message) {
      sanitizedMessage = message.replace(/[\x00-\x1F\x7F]/g, '').trim();
      if (sanitizedMessage.length === 0 || sanitizedMessage.length > 1600) {
        return new Response(
          JSON.stringify({ error: 'El mensaje debe tener entre 1 y 1600 caracteres' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // 6. Get Twilio credentials
    const accountSid = Deno.env.get('TWILIO_ACCOUNT_SID');
    const authToken = Deno.env.get('TWILIO_AUTH_TOKEN');
    const fromNumber = Deno.env.get('TWILIO_WHATSAPP_FROM');

    if (!accountSid || !authToken || !fromNumber) {
      console.error('Twilio credentials not configured');
      return new Response(
        JSON.stringify({ error: 'Credenciales de Twilio no configuradas' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 7. Format numbers for WhatsApp
    const whatsappTo = `whatsapp:${cleanedPhone}`;
    const whatsappFrom = fromNumber.startsWith('whatsapp:') ? fromNumber : `whatsapp:${fromNumber}`;

    console.log(`Sending WhatsApp to ${whatsappTo} from ${whatsappFrom}`);

    // 8. Build request body - use Content Template for production, Body for sandbox
    const bodyParams: Record<string, string> = {
      To: whatsappTo,
      From: whatsappFrom,
    };

    if (contentSid) {
      // Production: use pre-approved Content Template
      bodyParams.ContentSid = contentSid;
      if (contentVariables) {
        bodyParams.ContentVariables = JSON.stringify(contentVariables);
      }
      console.log(`Using Content Template: ${contentSid}`);
    } else {
      // Sandbox/session: use free-text Body
      bodyParams.Body = sanitizedMessage;
    }

    // 9. Send the message via Twilio
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;

    const response = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + btoa(`${accountSid}:${authToken}`),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(bodyParams),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('Twilio error:', result);
      return new Response(
        JSON.stringify({ error: result.message || 'Error al enviar mensaje de WhatsApp' }),
        { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Message sent successfully:', result.sid);

    // 9. Log the action to audit_log using service role client
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (serviceRoleKey) {
      const serviceClient = createClient(supabaseUrl, serviceRoleKey);
      await serviceClient.from('audit_log').insert({
        actor_id: userId,
        accion: 'ENVIAR_WHATSAPP',
        entidad: 'whatsapp_message',
        entidad_id: result.sid,
        detalles_json: {
          to: whatsappTo,
          content_sid: contentSid || null,
          message_preview: sanitizedMessage ? sanitizedMessage.substring(0, 50) + (sanitizedMessage.length > 50 ? '...' : '') : '(template)',
          status: result.status
        }
      });
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        messageSid: result.sid,
        status: result.status 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error in enviar-whatsapp:', error);
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
