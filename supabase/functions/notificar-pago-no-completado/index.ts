import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { getAuthContext } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

interface RequestBody {
  to: string;
  nombre_equipo: string;
  monto?: number;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const auth = await getAuthContext(req, ["ADMIN", "FINANZAS", "OPERACIONES"]);
    if (!auth.userId || !auth.isStaff) {
      return new Response(
        JSON.stringify({ error: "No autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body: RequestBody = await req.json();
    const { to, nombre_equipo, monto } = body;

    if (!to || !nombre_equipo || typeof to !== "string" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
      return new Response(
        JSON.stringify({ error: "Faltan campos válidos: to, nombre_equipo" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const montoTxt = monto ? `$${(monto / 100).toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN` : "el monto correspondiente";

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
        <div style="background: #183250; padding: 24px; text-align: center; border-radius: 8px 8px 0 0;">
          <h1 style="color: #F1CE81; margin: 0; font-size: 22px;">Tu pago no se completó</h1>
        </div>
        <div style="background: #ffffff; padding: 32px 24px; border: 1px solid #e5e5e5; border-radius: 0 0 8px 8px;">
          <p style="font-size: 16px;">Hola <strong>${nombre_equipo}</strong>,</p>

          <p style="font-size: 15px; line-height: 1.6;">
            Detectamos que tu intento de inscripción al torneo no se procesó correctamente en nuestro sistema de cobros (Stripe).
            <strong>No se realizó ningún cargo a tu tarjeta</strong>, pero tu inscripción quedó marcada como <strong>PENDIENTE DE PAGO</strong>.
          </p>

          <div style="background: #FEF3C7; border-left: 4px solid #F59E0B; padding: 16px; margin: 20px 0; border-radius: 4px;">
            <p style="margin: 0; font-size: 14px;">
              <strong>Acción requerida:</strong> Para completar tu inscripción, ingresa a la app, ve a la sección
              <strong>"Inscripción Pendiente"</strong> y reintenta el pago de ${montoTxt}.
            </p>
          </div>

          <div style="text-align: center; margin: 28px 0;">
            <a href="https://torneosmastersdelgolfo.lovable.app/inscripcion/pendiente"
               style="background: #183250; color: #F1CE81; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              Reintentar mi pago
            </a>
          </div>

          <p style="font-size: 14px; color: #666; line-height: 1.6;">
            Si ya intentaste pagar varias veces o tienes alguna duda, por favor responde a este correo o contáctanos por WhatsApp.
            Estamos para ayudarte.
          </p>

          <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 24px 0;">

          <p style="font-size: 12px; color: #888; text-align: center; margin: 0;">
            Torneos Masters del Golfo · Este mensaje es automático.
          </p>
        </div>
      </div>
    `;

    const { data, error } = await resend.emails.send({
      from: "Torneos Masters del Golfo <onboarding@resend.dev>",
      to: [to],
      subject: "Tu pago no se completó - Reintenta tu inscripción",
      html,
    });

    if (error) {
      console.error("Error Resend:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("Correo enviado:", data);

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("Error en notificar-pago-no-completado:", e);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
};

serve(handler);
