import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET no configurado");
    return new Response(JSON.stringify({ error: "Webhook secret missing" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return new Response(JSON.stringify({ error: "Missing stripe-signature header" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid signature";
    console.error("Webhook signature verification failed:", msg);
    return new Response(JSON.stringify({ error: `Webhook Error: ${msg}` }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  console.log(`Webhook recibido: ${event.type} (${event.id})`);

  // Solo procesamos checkout.session.completed
  if (event.type !== "checkout.session.completed") {
    return new Response(JSON.stringify({ received: true, ignored: event.type }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  const inscripcionId = session.metadata?.inscripcion_id;

  if (!inscripcionId) {
    console.warn("Sesión sin inscripcion_id en metadata:", session.id);
    return new Response(JSON.stringify({ received: true, warning: "No inscripcion_id" }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (session.payment_status !== "paid") {
    console.log(`Sesión ${session.id} no pagada, status=${session.payment_status}`);
    return new Response(JSON.stringify({ received: true, skipped: "not_paid" }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const paymentIntentId = typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;
    const totalRealCobrado = session.amount_total;

    // Idempotente: actualizar solo si no está ya PAGADO
    const { error: updError } = await supabase
      .from("inscripciones")
      .update({
        estado_pago: "PAGADO",
        referencia: paymentIntentId ?? null,
        total: totalRealCobrado ?? undefined,
        updated_at: new Date().toISOString(),
      })
      .eq("id", inscripcionId)
      .neq("estado_pago", "PAGADO");

    if (updError) {
      console.error("Error actualizando inscripción:", updError);
      throw updError;
    }

    // Obtener torneo + equipo para registrar ingreso
    const { data: insc, error: inscError } = await supabase
      .from("inscripciones")
      .select("torneo_id, equipo:equipos(nombre)")
      .eq("id", inscripcionId)
      .single();

    if (inscError || !insc) {
      console.error("Error obteniendo inscripción tras update:", inscError);
    } else if (insc.torneo_id && totalRealCobrado) {
      const equipoNombre = (insc.equipo as any)?.nombre || "";
      const origenLabel = equipoNombre ? `Inscripción - ${equipoNombre}` : "Stripe";
      await supabase.from("ingresos").upsert(
        {
          torneo_id: insc.torneo_id,
          tipo: "inscripcion",
          origen: origenLabel,
          monto: totalRealCobrado,
          referencia: inscripcionId,
          fecha: new Date().toISOString(),
        },
        { onConflict: "referencia,tipo" }
      );
    }

    console.log(`Webhook procesado: inscripción ${inscripcionId} marcada PAGADO`);

    return new Response(JSON.stringify({ received: true, processed: inscripcionId }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error desconocido";
    console.error("Error procesando webhook:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
