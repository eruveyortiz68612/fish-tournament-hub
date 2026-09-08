import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;

    if (!user?.email) {
      throw new Error("Usuario no autenticado");
    }

    const { inscripcionId, line_items } = await req.json();

    if (!inscripcionId || !line_items || line_items.length === 0) {
      throw new Error("Datos de inscripción inválidos");
    }

    // Bloquear cobros reales en torneos de prueba
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );
    const { data: inscripcionRow } = await adminClient
      .from("inscripciones")
      .select("torneo_id, torneos!inner(es_prueba)")
      .eq("id", inscripcionId)
      .maybeSingle();
    if ((inscripcionRow as any)?.torneos?.es_prueba) {
      return new Response(
        JSON.stringify({ error: "El torneo de prueba no admite pagos con tarjeta. Usa transferencia simulada." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }


    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Buscar customer existente por email; si no existe, Stripe Checkout lo creará vía customer_email
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    const customerId = customers.data.length > 0 ? customers.data[0].id : undefined;

    // Crear sesión de checkout DIRECTAMENTE — sin search() previo, sin guardar cs_* en DB.
    // La sesión viaja al success_url vía session_id en query, donde verificar-pago la confirma.
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      line_items,
      mode: "payment",
      success_url: `${req.headers.get("origin")}/inscripcion/success?session_id={CHECKOUT_SESSION_ID}&inscripcion_id=${inscripcionId}`,
      cancel_url: `${req.headers.get("origin")}/inscripcion`,
      metadata: {
        inscripcion_id: inscripcionId,
        user_id: user.id,
      },
      // Propagar metadata al PaymentIntent para que stripe-payout-sync
      // pueda mapear directamente PI -> inscripción sin depender de la sesión.
      payment_intent_data: {
        metadata: {
          inscripcion_id: inscripcionId,
          user_id: user.id,
        },
      },
    });

    console.log("Checkout session created:", session.id, "for inscripcion:", inscripcionId);

    return new Response(JSON.stringify({ url: session.url, sessionId: session.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Error en create-checkout:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
