import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface EmailRequest {
  inscripcionId: string;
  email: string;
  equipoNombre?: string;
  torneoNombre?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { inscripcionId, email, equipoNombre, torneoNombre }: EmailRequest = await req.json();

    console.log("Enviando email de confirmación a:", email);

    // Llamar al API de Resend directamente con fetch
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Torneos de Pesca <onboarding@resend.dev>",
        to: [email],
        subject: "Confirmación de Inscripción - Torneo de Pesca",
        html: `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0; font-size: 28px;">¡Inscripción Confirmada!</h1>
              </div>
              
              <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px;">
                <p style="font-size: 16px; margin-bottom: 20px;">
                  ¡Excelentes noticias! Tu inscripción ha sido confirmada exitosamente.
                </p>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
                  <h2 style="color: #667eea; margin-top: 0; font-size: 20px;">Detalles de la Inscripción</h2>
                  ${equipoNombre ? `<p><strong>Equipo:</strong> ${equipoNombre}</p>` : ''}
                  ${torneoNombre ? `<p><strong>Torneo:</strong> ${torneoNombre}</p>` : ''}
                  <p><strong>ID de Inscripción:</strong> <code style="background: #f3f4f6; padding: 4px 8px; border-radius: 4px; font-family: monospace;">${inscripcionId}</code></p>
                </div>
                
                <div style="background: #fef3c7; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f59e0b;">
                  <p style="margin: 0; font-size: 14px;">
                    <strong>📋 Importante:</strong> Guarda esta confirmación y presenta tu ID de inscripción el día del torneo.
                  </p>
                </div>
                
                <p style="font-size: 14px; color: #6b7280; margin-top: 30px;">
                  Si tienes alguna pregunta, no dudes en contactarnos.
                </p>
                
                <p style="font-size: 14px; color: #6b7280; margin-top: 20px;">
                  ¡Nos vemos en el torneo! 🎣
                </p>
              </div>
              
              <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
                <p style="margin: 0;">Este es un correo automático, por favor no respondas a este mensaje.</p>
              </div>
            </body>
          </html>
        `,
      }),
    });

    if (!resendResponse.ok) {
      const errorText = await resendResponse.text();
      console.error("Error de Resend API:", errorText);
      throw new Error(`Resend API error: ${resendResponse.status} - ${errorText}`);
    }

    const resendData = await resendResponse.json();
    console.log("Email enviado exitosamente:", resendData);

    return new Response(
      JSON.stringify({ success: true, data: resendData }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Error enviando email:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message || "Error al enviar el email" 
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
