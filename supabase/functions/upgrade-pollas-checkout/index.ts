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

  const json = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json(401, { error: "Unauthorized" });
    }
    const token = authHeader.replace("Bearer ", "");
    const { data: userData } = await supabaseClient.auth.getUser(token);
    const user = userData.user;
    
    if (!user?.email) {
      return json(401, { error: "Usuario no autenticado" });
    }

    const body = await req.json();
    const { inscripcionId, line_items } = body;
    const pollaIds: string[] = Array.from(new Set<string>(body.pollaIds ?? []));

    console.log("Upgrade pollas request:", { inscripcionId, pollaIds, line_items });

    if (!inscripcionId || pollaIds.length === 0 || !line_items || line_items.length === 0) {
      return json(400, { error: "Datos de upgrade inválidos" });
    }

    // Verify that the user owns this inscription (use admin to bypass RLS for join)
    const { data: inscripcion, error: inscError } = await supabaseAdmin
      .from("inscripciones")
      .select(`
        id,
        equipo_id,
        estado_pago,
        torneos!inner ( es_prueba ),
        equipos!inner (
          id,
          participantes!inner (
            user_id
          )
        )
      `)
      .eq("id", inscripcionId)
      .single();

    if (inscError || !inscripcion) {
      console.error("Error fetching inscripcion:", inscError);
      return json(404, { error: "Inscripción no encontrada" });
    }

    // Check if user is part of the team
    const equipoData = inscripcion.equipos as any;
    const isTeamMember = equipoData?.participantes?.some((p: any) => p.user_id === user.id);
    
    if (!isTeamMember) {
      return json(403, { error: "No tienes permiso para modificar esta inscripción" });
    }

    if (inscripcion.estado_pago !== "PAGADO") {
      return json(400, { error: "La inscripción original debe estar pagada primero" });
    }

    if ((inscripcion as any).torneos?.es_prueba) {
      return json(400, { error: "El torneo de prueba no admite pagos con tarjeta. Usa transferencia simulada." });
    }

    // Verify pollas exist and get their info (pollas table is public, but use admin for consistency)
    const { data: pollas, error: pollasError } = await supabaseAdmin
      .from("pollas")
      .select("id, nombre, monto, stripe_price_id")
      .in("id", pollaIds);

    if (pollasError || !pollas) {
      console.error("Error fetching pollas:", pollasError);
      return json(400, { error: "No se pudieron cargar las pollas. Intenta de nuevo." });
    }

    const foundIds = new Set(pollas.map((p) => p.id));
    const missingIds = pollaIds.filter((id) => !foundIds.has(id));
    if (missingIds.length > 0) {
      return json(400, {
        error: "Algunas pollas ya no están disponibles. Actualiza la página e intenta de nuevo.",
        missingPollaIds: missingIds,
      });
    }

    // Check that none of these pollas are already purchased for this inscription
    const { data: existingPollas } = await supabaseAdmin
      .from("inscripcion_pollas")
      .select("polla_id")
      .eq("inscripcion_id", inscripcionId);

    const existingPollaIds = existingPollas?.map(ep => ep.polla_id) || [];
    const duplicatePollas = pollaIds.filter((id: string) => existingPollaIds.includes(id));
    
    if (duplicatePollas.length > 0) {
      return json(409, {
        error: "Ya tienes algunas de estas pollas. Actualiza la página e intenta de nuevo.",
        duplicatePollaIds: duplicatePollas,
      });
    }

    // Initialize Stripe
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Find or create Stripe customer
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }

    // Calculate total for metadata
    const totalMonto = pollas.reduce((sum, p) => sum + p.monto, 0);

    // Create checkout session for upgrade - redirect to dedicated success page
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      line_items,
      mode: "payment",
      success_url: `${req.headers.get("origin")}/upgrade-success?session_id={CHECKOUT_SESSION_ID}&inscripcion_id=${inscripcionId}`,
      cancel_url: `${req.headers.get("origin")}/mi-equipo?upgrade=cancelled`,
      metadata: {
        type: "polla_upgrade",
        inscripcion_id: inscripcionId,
        polla_ids: JSON.stringify(pollaIds),
        total_monto: totalMonto.toString(),
        user_id: user.id,
      },
    });

    console.log("Upgrade checkout session created:", session.id);

    return json(200, { url: session.url, sessionId: session.id });
  } catch (error) {
    console.error("Error en upgrade-pollas-checkout:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    return json(500, { error: errorMessage });
  }
});
