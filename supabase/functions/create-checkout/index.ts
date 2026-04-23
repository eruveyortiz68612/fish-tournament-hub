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

  // Service-role client to update inscripciones.referencia (bypass RLS)
  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization")!;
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

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // IDEMPOTENCY: buscar sesión abierta existente para esta inscripción antes de crear otra.
    // NOTA: el query DSL de Stripe NO soporta el campo `status` para checkout sessions
    // (causaba errores `parameter_unknown` en Stripe). Buscamos solo por metadata
    // y filtramos por `status === "open"` y `expires_at` en código.
    try {
      const existing = await stripe.checkout.sessions.search({
        query: `metadata['inscripcion_id']:'${inscripcionId}'`,
        limit: 5,
      });

      const nowMs = Date.now();
      const reusable = existing.data.find((s) => {
        const isOpen = s.status === "open";
        const notExpired = !s.expires_at || s.expires_at * 1000 > nowMs;
        return isOpen && notExpired && !!s.url;
      });

      if (reusable) {
        console.log("Reutilizando checkout session existente:", reusable.id);
        return new Response(
          JSON.stringify({ url: reusable.url, sessionId: reusable.id, reused: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
        );
      }
    } catch (searchError) {
      // Si search falla (p.ej. cuenta sin acceso a search API), continuamos creando una nueva
      const msg = searchError instanceof Error ? searchError.message : String(searchError);
      console.warn("No se pudo buscar sesiones existentes, creando una nueva:", msg);
    }

    // Buscar o crear cliente de Stripe
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }

    // Crear sesión de checkout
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
    });

    console.log("Checkout session created:", session.id);

    // Guardar session.id en inscripciones.referencia para reintentos
    try {
      await supabaseAdmin
        .from("inscripciones")
        .update({ referencia: session.id })
        .eq("id", inscripcionId);
    } catch (updateError) {
      console.warn("No se pudo guardar session.id en inscripcion:", updateError);
    }

    return new Response(JSON.stringify({ url: session.url, sessionId: session.id, reused: false }), {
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
