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

  try {
    // Auth: solo ADMIN puede ejecutar reconciliación
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = claimsData.claims.sub;
    const { data: isAdminData } = await supabaseAuth.rpc("has_role", {
      _user_id: userId,
      _role: "ADMIN",
    });

    if (!isAdminData) {
      return new Response(JSON.stringify({ error: "Forbidden: requires ADMIN role" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Service role para escribir
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Obtener inscripciones Stripe pendientes
    const { data: pendientes, error: pendError } = await supabase
      .from("inscripciones")
      .select("id, equipo_id, torneo_id, total, created_at, equipo:equipos(nombre, email)")
      .eq("metodo_pago", "stripe")
      .eq("estado_pago", "PENDIENTE_PAGO");

    if (pendError) throw pendError;

    const summary = {
      total: pendientes?.length || 0,
      reconciliadas: 0,
      no_pagadas: 0,
      errores: 0,
      detalles: [] as any[],
    };

    for (const insc of pendientes || []) {
      try {
        // Buscar sessions de Stripe con esta inscripcion_id en metadata
        // Stripe permite buscar por metadata, pero requiere search API
        const result = await stripe.checkout.sessions.search({
          query: `metadata['inscripcion_id']:'${insc.id}'`,
          limit: 5,
        });

        const paidSession = result.data.find((s) => s.payment_status === "paid");

        if (!paidSession) {
          summary.no_pagadas++;
          summary.detalles.push({
            inscripcion_id: insc.id,
            equipo: insc.equipo?.nombre,
            estado: "sin_pago_en_stripe",
          });
          continue;
        }

        const paymentIntentId = typeof paidSession.payment_intent === "string"
          ? paidSession.payment_intent
          : paidSession.payment_intent?.id;
        const totalRealCobrado = paidSession.amount_total || insc.total;

        // Update inscripción (idempotente: solo si no es PAGADO)
        const { error: updError } = await supabase
          .from("inscripciones")
          .update({
            estado_pago: "PAGADO",
            referencia: paymentIntentId ?? null,
            total: totalRealCobrado,
            updated_at: new Date().toISOString(),
          })
          .eq("id", insc.id)
          .neq("estado_pago", "PAGADO");

        if (updError) throw updError;

        // Registrar ingreso (idempotente con upsert)
        const equipoNombre = insc.equipo?.nombre || "";
        const origenLabel = equipoNombre
          ? `Inscripción - ${equipoNombre}`
          : "Stripe";

        await supabase.from("ingresos").upsert(
          {
            torneo_id: insc.torneo_id,
            tipo: "inscripcion",
            origen: origenLabel,
            monto: totalRealCobrado,
            referencia: insc.id,
            fecha: new Date().toISOString(),
          },
          { onConflict: "referencia,tipo" }
        );

        summary.reconciliadas++;
        summary.detalles.push({
          inscripcion_id: insc.id,
          equipo: insc.equipo?.nombre,
          estado: "reconciliada",
          payment_intent: paymentIntentId,
          monto: totalRealCobrado,
        });
      } catch (e) {
        summary.errores++;
        const msg = e instanceof Error ? e.message : "unknown";
        console.error(`Error reconciliando ${insc.id}:`, msg);
        summary.detalles.push({
          inscripcion_id: insc.id,
          equipo: insc.equipo?.nombre,
          estado: "error",
          error: msg,
        });
      }
    }

    console.log("Reconciliación completada:", summary);

    return new Response(JSON.stringify(summary), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error desconocido";
    console.error("Error en stripe-reconciliar-pendientes:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
