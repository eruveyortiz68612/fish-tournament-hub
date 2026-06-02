import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    // Require authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ success: false, error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const authClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(
      authHeader.replace("Bearer ", "")
    );
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ success: false, error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { sessionId } = await req.json();
    
    if (!sessionId) {
      throw new Error("Session ID requerido");
    }

    console.log("Verifying upgrade payment for session:", sessionId);

    // Initialize Stripe
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Get session from Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    
    console.log("Session status:", session.payment_status, "Metadata:", session.metadata);

    if (session.payment_status !== "paid") {
      return new Response(JSON.stringify({ 
        success: false, 
        error: "Pago no completado" 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Check if this is a polla upgrade
    if (session.metadata?.type !== "polla_upgrade") {
      return new Response(JSON.stringify({ 
        success: false, 
        error: "Esta sesión no es de upgrade de pollas" 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const inscripcionId = session.metadata.inscripcion_id;
    const pollaIds = JSON.parse(session.metadata.polla_ids || "[]");
    const totalMonto = parseInt(session.metadata.total_monto || "0");

    if (!inscripcionId || pollaIds.length === 0) {
      throw new Error("Metadata incompleta en la sesión");
    }

    // Check if pollas were already added (idempotency)
    const { data: existingPollas } = await supabaseAdmin
      .from("inscripcion_pollas")
      .select("polla_id")
      .eq("inscripcion_id", inscripcionId)
      .in("polla_id", pollaIds);

    // Get pollas info for the response (needed for both cases)
    const { data: pollasInfo } = await supabaseAdmin
      .from("pollas")
      .select("id, nombre, monto")
      .in("id", pollaIds);

    if (existingPollas && existingPollas.length === pollaIds.length) {
      console.log("Pollas already added, returning success");
      return new Response(JSON.stringify({ 
        success: true, 
        message: "Pollas ya fueron agregadas",
        alreadyProcessed: true,
        pollasAgregadas: pollasInfo || [],
        totalPagado: totalMonto,
        inscripcionId: inscripcionId
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Get polla info for each polla
    const { data: pollas } = await supabaseAdmin
      .from("pollas")
      .select("id, nombre, monto")
      .in("id", pollaIds);

    if (!pollas || pollas.length === 0) {
      throw new Error("No se encontraron las pollas");
    }

    // Insert new inscripcion_pollas records
    const inscripcionPollasToInsert = pollas.map(polla => ({
      inscripcion_id: inscripcionId,
      polla_id: polla.id,
      aporte: polla.monto,
      estado: "activa",
    }));

    const { error: insertError } = await supabaseAdmin
      .from("inscripcion_pollas")
      .insert(inscripcionPollasToInsert);

    if (insertError) {
      console.error("Error inserting inscripcion_pollas:", insertError);
      throw new Error("Error al agregar las pollas a la inscripción");
    }

    // Update inscripcion total
    const { data: currentInscripcion } = await supabaseAdmin
      .from("inscripciones")
      .select("total")
      .eq("id", inscripcionId)
      .single();

    if (currentInscripcion) {
      const newTotal = currentInscripcion.total + totalMonto;
      await supabaseAdmin
        .from("inscripciones")
        .update({ total: newTotal, updated_at: new Date().toISOString() })
        .eq("id", inscripcionId);
    }

    console.log("Upgrade completed successfully for inscripcion:", inscripcionId);

    return new Response(JSON.stringify({ 
      success: true, 
      message: "Pollas agregadas exitosamente",
      pollasAgregadas: pollas,
      totalPagado: totalMonto,
      inscripcionId: inscripcionId
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    console.error("Error en verificar-upgrade-pago:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    return new Response(JSON.stringify({ success: false, error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
