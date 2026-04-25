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

    // Inscripciones pendientes (PENDIENTE_PAGO o EN_REVISION) con método stripe
    const { data: pendientes, error: pendError } = await supabase
      .from("inscripciones")
      .select("id, equipo_id, torneo_id, total, referencia, created_at, equipo:equipos(nombre, email)")
      .eq("metodo_pago", "stripe")
      .in("estado_pago", ["PENDIENTE_PAGO", "EN_REVISION"]);

    if (pendError) throw pendError;

    const summary = {
      pendientes_total: pendientes?.length || 0,
      reconciliadas: 0,
      no_pagadas: 0,
      errores: 0,
      normalizadas_pi: 0,
      detalles: [] as any[],
    };

    // Pre-cargar Payment Intents recientes UNA sola vez (sin search()).
    // Listamos los últimos 100 PIs y filtramos en memoria por metadata.inscripcion_id.
    let recentPIs: Stripe.PaymentIntent[] = [];
    try {
      const piList = await stripe.paymentIntents.list({ limit: 100 });
      recentPIs = piList.data;
    } catch (e) {
      console.warn("No se pudo listar payment intents:", e instanceof Error ? e.message : e);
    }

    // Procesar pendientes
    for (const insc of pendientes || []) {
      try {
        let paymentIntentId: string | null = null;
        let amountReceived: number | null = null;

        // Intento 1: si la referencia es un cs_* (legado), retrieve directo a la sesión
        if (typeof insc.referencia === "string" && insc.referencia.startsWith("cs_")) {
          try {
            const s = await stripe.checkout.sessions.retrieve(insc.referencia);
            if (s.payment_status === "paid") {
              paymentIntentId = typeof s.payment_intent === "string"
                ? s.payment_intent
                : s.payment_intent?.id ?? null;
              amountReceived = s.amount_total ?? null;
            }
          } catch (e) {
            console.warn("retrieve session falló para", insc.referencia, e instanceof Error ? e.message : e);
          }
        }

        // Intento 2: si referencia ya es un pi_*, retrieve directo
        if (!paymentIntentId && typeof insc.referencia === "string" && insc.referencia.startsWith("pi_")) {
          try {
            const pi = await stripe.paymentIntents.retrieve(insc.referencia);
            if (pi.status === "succeeded") {
              paymentIntentId = pi.id;
              amountReceived = pi.amount_received ?? pi.amount ?? null;
            }
          } catch (e) {
            console.warn("retrieve PI falló para", insc.referencia, e instanceof Error ? e.message : e);
          }
        }

        // Intento 3: cruzar contra lista reciente de PIs por metadata.inscripcion_id
        if (!paymentIntentId) {
          const matched = recentPIs.find(
            (pi) => pi.status === "succeeded" && pi.metadata?.inscripcion_id === insc.id
          );
          if (matched) {
            paymentIntentId = matched.id;
            amountReceived = matched.amount_received ?? matched.amount ?? null;
          }
        }

        if (!paymentIntentId) {
          summary.no_pagadas++;
          summary.detalles.push({
            inscripcion_id: insc.id,
            equipo: (insc.equipo as any)?.nombre,
            estado: "sin_pago_en_stripe",
          });
          continue;
        }

        const totalRealCobrado = amountReceived ?? insc.total;

        const { error: updError } = await supabase
          .from("inscripciones")
          .update({
            estado_pago: "PAGADO",
            referencia: paymentIntentId,
            total: totalRealCobrado,
            updated_at: new Date().toISOString(),
          })
          .eq("id", insc.id)
          .neq("estado_pago", "PAGADO");

        if (updError) throw updError;

        const equipoNombre = (insc.equipo as any)?.nombre || "";
        const origenLabel = equipoNombre ? `Inscripción - ${equipoNombre}` : "Stripe";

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
          equipo: (insc.equipo as any)?.nombre,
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
          equipo: (insc.equipo as any)?.nombre,
          estado: "error",
          error: msg,
        });
      }
    }

    // Normalizar PAGADOs con cs_* legados -> pi_*
    const { data: pagadosCs } = await supabase
      .from("inscripciones")
      .select("id, torneo_id, referencia, total, equipo:equipos(nombre)")
      .eq("metodo_pago", "stripe")
      .eq("estado_pago", "PAGADO")
      .like("referencia", "cs_%");

    for (const insc of pagadosCs || []) {
      try {
        if (!insc.referencia) continue;
        const s = await stripe.checkout.sessions.retrieve(insc.referencia);
        const pi = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
        if (pi) {
          await supabase
            .from("inscripciones")
            .update({ referencia: pi, updated_at: new Date().toISOString() })
            .eq("id", insc.id);
          summary.normalizadas_pi++;
          summary.detalles.push({
            inscripcion_id: insc.id,
            equipo: (insc.equipo as any)?.nombre,
            estado: "normalizada_pi",
            payment_intent: pi,
          });
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : "unknown";
        console.warn(`No se pudo normalizar ${insc.id}:`, msg);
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
