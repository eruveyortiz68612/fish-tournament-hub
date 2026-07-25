import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { getAuthContext, isTeamMember } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface EmailRequest {
  inscripcionId: string;
  email: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const auth = await getAuthContext(req, ["ADMIN", "FINANZAS", "OPERACIONES"]);
    if (!auth.userId) {
      return new Response(JSON.stringify({ error: "No autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { inscripcionId }: EmailRequest = await req.json();
    if (!inscripcionId || typeof inscripcionId !== "string") {
      return new Response(JSON.stringify({ error: "inscripcionId requerido" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Crear cliente de Supabase
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Obtener información completa de la inscripción
    const { data: inscripcion, error: inscripcionError } = await supabaseClient
      .from("inscripciones")
      .select(`
        *,
        torneos(nombre, fechas, sede),
        equipos(nombre, capitan, contacto, email, permiso_num),
        inscripcion_pollas(*, pollas(nombre, monto))
      `)
      .eq("id", inscripcionId)
      .single();

    if (inscripcionError || !inscripcion) {
      throw new Error(`Error al obtener inscripción: ${inscripcionError?.message}`);
    }

    // Authorization: staff OR team member of the inscription
    if (!auth.isStaff) {
      const member = await isTeamMember(auth.userId, inscripcion.equipo_id);
      if (!member) {
        return new Response(JSON.stringify({ error: "No autorizado" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Send ONLY to the email on file for the team (ignore attacker-supplied email)
    const email = inscripcion.equipos?.email;
    if (!email) {
      return new Response(JSON.stringify({ error: "El equipo no tiene email registrado" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    console.log("Enviando email de confirmación a:", email);


    const equipoNombre = inscripcion.equipos?.nombre || "Equipo";
    const torneoNombre = inscripcion.torneos?.nombre || "Torneo";
    const torneoFechas = inscripcion.torneos?.fechas || "";
    const torneoSede = inscripcion.torneos?.sede || "";
    const capitan = inscripcion.equipos?.capitan || "";
    const contacto = inscripcion.equipos?.contacto || "";

    // Los montos se almacenan en centavos (integer) en la BD
    const formatMXNFromCents = (cents: number) =>
      (cents / 100).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    
    // Calcular total de pollas
    const totalPollas = inscripcion.inscripcion_pollas?.reduce((sum: number, ip: any) => sum + (ip.aporte || 0), 0) || 0;
    
    // Generar lista de pollas
    let pollasHTML = "";
    if (inscripcion.inscripcion_pollas && inscripcion.inscripcion_pollas.length > 0) {
      pollasHTML = inscripcion.inscripcion_pollas.map((ip: any) => `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${ip.pollas?.nombre || 'Polla'}</td>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${formatMXNFromCents(ip.aporte || 0)}</td>
        </tr>
      `).join("");
    }

    // Generar URL del recibo PDF
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const reciboUrl = `${supabaseUrl}/functions/v1/generar-recibo-pdf?id=${inscripcionId}`;
    console.log("URL del recibo PDF:", reciboUrl);

    // Generar URL del QR code usando API gratuita de QR Server
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(reciboUrl)}&bgcolor=ffffff&color=667eea`;
    console.log("URL del QR code:", qrCodeUrl);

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
        subject: `Recibo de Inscripción - ${torneoNombre}`,
        html: `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0; font-size: 28px;">🎣 Recibo de Inscripción</h1>
              </div>
              
              <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px;">
                <p style="font-size: 16px; margin-bottom: 20px;">
                  ¡Gracias por tu inscripción! Aquí está tu recibo de compra.
                </p>

                <!-- QR Code y Botón para descargar PDF -->
                <div style="text-align: center; margin: 25px 0; background: white; padding: 25px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
                  <p style="margin: 0 0 15px 0; font-weight: bold; color: #667eea; font-size: 16px;">📱 Escanea para ver tu recibo</p>
                  <a href="${reciboUrl}" target="_blank">
                    <img src="${qrCodeUrl}" alt="QR Code para recibo PDF" style="width: 180px; height: 180px; border: 3px solid #667eea; border-radius: 8px; padding: 8px; background: white;" />
                  </a>
                  <p style="margin: 15px 0 0 0; font-size: 12px; color: #6b7280;">Escanea el código QR con tu teléfono</p>
                  <div style="margin-top: 20px;">
                    <a href="${reciboUrl}" target="_blank" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; padding: 12px 25px; border-radius: 8px; font-weight: bold; font-size: 14px;">
                      📄 Descargar Recibo PDF
                    </a>
                  </div>
                </div>
                
                <!-- Información del Torneo -->
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
                  <h2 style="color: #667eea; margin-top: 0; font-size: 20px;">Información del Torneo</h2>
                  <p><strong>Torneo:</strong> ${torneoNombre}</p>
                  <p><strong>Fechas:</strong> ${torneoFechas}</p>
                  <p><strong>Sede:</strong> ${torneoSede}</p>
                </div>

                <!-- Información del Equipo -->
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #10b981;">
                  <h2 style="color: #10b981; margin-top: 0; font-size: 20px;">Información del Equipo</h2>
                  <p><strong>Equipo:</strong> ${equipoNombre}</p>
                  <p><strong>Capitán:</strong> ${capitan}</p>
                  <p><strong>Contacto:</strong> ${contacto}</p>
                  <p><strong>ID de Inscripción:</strong> <code style="background: #f3f4f6; padding: 4px 8px; border-radius: 4px; font-family: monospace;">${inscripcionId}</code></p>
                </div>

                <!-- Detalle de Pago -->
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f59e0b;">
                  <h2 style="color: #f59e0b; margin-top: 0; font-size: 20px;">Detalle de Pago</h2>
                  <table style="width: 100%; border-collapse: collapse; margin: 10px 0;">
                    <thead>
                      <tr style="background: #f9fafb;">
                        <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e7eb;">Concepto</th>
                        <th style="padding: 8px; text-align: right; border-bottom: 2px solid #e5e7eb;">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">Inscripción al Torneo</td>
                        <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${formatMXNFromCents((inscripcion.total || 0) - totalPollas)}</td>
                      </tr>
                      ${pollasHTML}
                      <tr style="background: #f9fafb; font-weight: bold; font-size: 16px;">
                        <td style="padding: 12px; border-top: 2px solid #e5e7eb;">Total Pagado</td>
                        <td style="padding: 12px; border-top: 2px solid #e5e7eb; text-align: right; color: #667eea;">$${formatMXNFromCents(inscripcion.total || 0)}</td>
                      </tr>
                    </tbody>
                  </table>
                  <p style="font-size: 14px; margin-top: 10px;">
                    <strong>Método de Pago:</strong> ${inscripcion.metodo_pago}
                    ${inscripcion.referencia ? `<br><strong>Referencia:</strong> ${inscripcion.referencia}` : ''}
                  </p>
                  <p style="font-size: 14px;">
                    <strong>Fecha:</strong> ${new Date(inscripcion.created_at).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </p>
                </div>
                
                <div style="background: #fef3c7; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f59e0b;">
                  <p style="margin: 0; font-size: 14px;">
                    <strong>📋 Importante:</strong> Guarda este recibo y presenta tu ID de inscripción el día del torneo. Puedes descargar el recibo PDF oficial usando el botón de arriba.
                  </p>
                </div>
                
                <p style="font-size: 14px; color: #6b7280; margin-top: 30px;">
                  Si tienes alguna pregunta sobre tu inscripción o pago, no dudes en contactarnos.
                </p>
                
                <p style="font-size: 14px; color: #6b7280; margin-top: 20px;">
                  ¡Nos vemos en el torneo! 🎣
                </p>
              </div>
              
              <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
                <p style="margin: 0;">Este es un correo automático, por favor no respondas a este mensaje.</p>
                <p style="margin: 5px 0 0 0;">Torneos de Pesca © ${new Date().getFullYear()}</p>
              </div>
            </body>
          </html>
        `,
      }),
    });

    if (!resendResponse.ok) {
      const errorText = await resendResponse.text();
      console.error("Error de Resend API:", errorText);

      // Resend "testing" restriction (no verified domain) -> don't fail the whole flow.
      // Returning 200 prevents the client from treating it as a fatal error/blank screen.
      let parsed: any = null;
      try {
        parsed = JSON.parse(errorText);
      } catch {
        // ignore
      }

      const isResendTestingRestriction =
        resendResponse.status === 403 &&
        (parsed?.name === "validation_error" ||
          (typeof parsed?.message === "string" &&
            parsed.message.includes("only send testing emails")) ||
          errorText.includes("only send testing emails"));

      if (isResendTestingRestriction) {
        return new Response(
          JSON.stringify({
            success: false,
            emailSent: false,
            code: "RESEND_DOMAIN_NOT_VERIFIED",
            error:
              "Email not sent because Resend is in testing mode. Verify a domain in Resend and update the FROM address.",
          }),
          {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Other Resend errors should still surface as server errors
      return new Response(
        JSON.stringify({
          success: false,
          emailSent: false,
          error: `Resend API error: ${resendResponse.status} - ${errorText}`,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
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
