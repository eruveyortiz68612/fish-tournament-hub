import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Usar service role key para no requerir autenticación de usuario
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const { sessionId, inscripcionId } = await req.json();

    if (!sessionId || !inscripcionId) {
      throw new Error("Faltan parámetros requeridos");
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Verificar el estado de la sesión de Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status !== "paid") {
      throw new Error("El pago no ha sido completado");
    }

    const paymentIntentId = typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;

    // Actualizar el estado de la inscripción
    const { error: updateError } = await supabaseClient
      .from("inscripciones")
      .update({
        estado_pago: "PAGADO",
        referencia: paymentIntentId ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", inscripcionId);

    if (updateError) {
      console.error("Error actualizando inscripción:", updateError);
      throw new Error("Error al actualizar la inscripción");
    }

    // Obtener inscripción completa para regresar datos al cliente sin depender de la sesión del navegador
    const { data: inscripcionData, error: inscripcionError } = await supabaseClient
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

    if (inscripcionError || !inscripcionData) {
      console.error("Error obteniendo inscripción completa:", inscripcionError);
      throw new Error("Error al obtener la inscripción verificada");
    }

    // Registrar el ingreso evitando duplicados por payment_intent
    if (inscripcionData.torneo_id && paymentIntentId) {
      const { data: existingIngreso } = await supabaseClient
        .from("ingresos")
        .select("id")
        .eq("referencia", paymentIntentId)
        .eq("tipo", "inscripcion")
        .maybeSingle();

      if (!existingIngreso) {
        await supabaseClient.from("ingresos").insert({
          torneo_id: inscripcionData.torneo_id,
          tipo: "inscripcion",
          origen: "Stripe",
          monto: inscripcionData.total,
          referencia: paymentIntentId,
          fecha: new Date().toISOString(),
        });
      }
    }

    console.log("Pago verificado exitosamente:", inscripcionId);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Pago verificado y registrado",
        inscripcionId,
        inscripcion: inscripcionData,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error en verificar-pago:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
