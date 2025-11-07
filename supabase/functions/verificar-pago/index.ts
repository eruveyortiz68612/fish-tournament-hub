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

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;

    if (!user) {
      throw new Error("Usuario no autenticado");
    }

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

    // Actualizar el estado de la inscripción
    const { error: updateError } = await supabaseClient
      .from("inscripciones")
      .update({
        estado_pago: "pagado",
        referencia: session.payment_intent as string,
        updated_at: new Date().toISOString(),
      })
      .eq("id", inscripcionId);

    if (updateError) {
      console.error("Error actualizando inscripción:", updateError);
      throw new Error("Error al actualizar la inscripción");
    }

    // Registrar el ingreso
    const { data: inscripcionData } = await supabaseClient
      .from("inscripciones")
      .select("total, torneo_id")
      .eq("id", inscripcionId)
      .single();

    if (inscripcionData) {
      await supabaseClient.from("ingresos").insert({
        torneo_id: inscripcionData.torneo_id,
        tipo: "inscripcion",
        origen: "Stripe",
        monto: inscripcionData.total,
        referencia: session.payment_intent as string,
        fecha: new Date().toISOString(),
      });
    }

    console.log("Pago verificado exitosamente:", inscripcionId);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Pago verificado y registrado",
        inscripcionId,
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
