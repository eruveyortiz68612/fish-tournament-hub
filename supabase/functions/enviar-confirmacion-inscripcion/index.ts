import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    const { inscripcionId, email } = await req.json();

    if (!inscripcionId || !email) {
      throw new Error("Faltan parámetros requeridos");
    }

    // Obtener datos completos de la inscripción
    const { data: inscripcion, error: inscripcionError } = await supabaseClient
      .from("inscripciones")
      .select(`
        *,
        equipo:equipos(*),
        torneo:torneos(*),
        inscripcion_pollas(
          *,
          polla:pollas(*)
        )
      `)
      .eq("id", inscripcionId)
      .single();

    if (inscripcionError || !inscripcion) {
      throw new Error("No se pudo obtener la información de la inscripción");
    }

    const equipo = inscripcion.equipo;
    const torneo = inscripcion.torneo;
    const pollas = inscripcion.inscripcion_pollas?.map((ip: any) => ip.polla) || [];

    const totalPollas = pollas.reduce((sum: number, p: any) => sum + (p.monto || 0), 0);
    const costoInscripcion = torneo?.costo_inscripcion || 200000;
    const total = (costoInscripcion + totalPollas) / 100;

    // Construir el HTML del email
    const pollasHtml = pollas.length > 0
      ? `
        <div style="margin-top: 16px;">
          <p style="color: #666; margin-bottom: 8px;"><strong>Pollas Seleccionadas:</strong></p>
          ${pollas
            .map(
              (polla: any) => `
            <div style="display: flex; justify-content: space-between; padding: 4px 0 4px 16px;">
              <span>${polla.nombre}</span>
              <span>$${polla.monto.toLocaleString()} MXN</span>
            </div>
          `
            )
            .join("")}
        </div>
      `
      : "";

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px;">¡Inscripción Confirmada!</h1>
          </div>
          
          <div style="background: white; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 8px 8px;">
            <p style="font-size: 16px; margin-bottom: 20px;">
              Hola <strong>${equipo.capitan}</strong>,
            </p>
            
            <p style="font-size: 16px; margin-bottom: 20px;">
              Tu inscripción al torneo <strong>${torneo.nombre}</strong> ha sido confirmada exitosamente.
            </p>

            <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 24px 0;">
              <h2 style="margin-top: 0; color: #667eea; font-size: 20px;">Datos del Equipo</h2>
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 8px 0; color: #666;">Nombre del Equipo:</td>
                  <td style="padding: 8px 0; font-weight: bold; text-align: right;">${equipo.nombre}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #666;">Capitán:</td>
                  <td style="padding: 8px 0; font-weight: bold; text-align: right;">${equipo.capitan}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #666;">Permiso:</td>
                  <td style="padding: 8px 0; font-weight: bold; text-align: right;">${equipo.permiso_num}</td>
                </tr>
              </table>
            </div>

            <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 24px 0;">
              <h2 style="margin-top: 0; color: #667eea; font-size: 20px;">Resumen de Pago</h2>
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 8px 0;">Inscripción Base:</td>
                  <td style="padding: 8px 0; text-align: right;">$${(costoInscripcion / 100).toLocaleString()} MXN</td>
                </tr>
              </table>
              ${pollasHtml}
              <div style="border-top: 2px solid #667eea; margin-top: 16px; padding-top: 16px;">
                <table style="width: 100%;">
                  <tr>
                    <td style="font-size: 18px; font-weight: bold;">Total Pagado:</td>
                    <td style="font-size: 18px; font-weight: bold; color: #667eea; text-align: right;">$${total.toLocaleString()} MXN</td>
                  </tr>
                </table>
              </div>
            </div>

            <div style="background: #e3f2fd; border-left: 4px solid #2196f3; padding: 16px; margin: 24px 0; border-radius: 4px;">
              <p style="margin: 0; color: #1976d2;">
                <strong>ID de Inscripción:</strong><br>
                <code style="font-size: 12px; background: white; padding: 4px 8px; border-radius: 4px; display: inline-block; margin-top: 8px;">${inscripcionId}</code>
              </p>
            </div>

            <p style="font-size: 16px; margin-top: 24px;">
              Presenta este correo o tu ID de inscripción el día del torneo.
            </p>

            <p style="font-size: 16px; margin-top: 24px;">
              ¡Nos vemos en el torneo!
            </p>

            <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e0e0e0; text-align: center; color: #666; font-size: 14px;">
              <p>Si tienes alguna pregunta, no dudes en contactarnos.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    // Enviar email usando Resend API directamente
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Torneos <onboarding@resend.dev>",
        to: [email],
        subject: `✅ Confirmación de Inscripción - ${torneo.nombre}`,
        html: htmlContent,
      }),
    });

    const emailData = await emailResponse.json();
    console.log("Email enviado exitosamente:", emailData);

    return new Response(JSON.stringify({ success: true, emailResponse }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error en enviar-confirmacion-inscripcion:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
});
