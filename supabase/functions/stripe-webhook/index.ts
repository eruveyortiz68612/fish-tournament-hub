import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
};

function log(stage: string, data: Record<string, unknown> = {}) {
  try {
    console.log(`[stripe-webhook] ${stage} ${JSON.stringify(data)}`);
  } catch {
    console.log(`[stripe-webhook] ${stage}`);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // GET de healthcheck para validar que el endpoint está vivo y accesible
  if (req.method === "GET") {
    log("healthcheck", { ok: true, ts: new Date().toISOString() });
    return new Response(
      JSON.stringify({
        ok: true,
        function: "stripe-webhook",
        message: "alive",
        ts: new Date().toISOString(),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  log("request_received", {
    method: req.method,
    has_signature: !!req.headers.get("stripe-signature"),
    ua: req.headers.get("user-agent") ?? null,
  });

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!webhookSecret) {
    log("error_no_secret", {});
    return new Response(JSON.stringify({ error: "Webhook secret missing" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    log("error_no_signature", {});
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
    log("error_signature_verification", { msg });
    return new Response(JSON.stringify({ error: `Webhook Error: ${msg}` }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  log("event_received", { id: event.id, type: event.type, livemode: event.livemode });

  // Aceptamos varios eventos relevantes para máxima cobertura
  const handled = new Set([
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "payment_intent.succeeded",
  ]);
  if (!handled.has(event.type)) {
    log("event_ignored", { id: event.id, type: event.type });
    return new Response(JSON.stringify({ received: true, ignored: event.type }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    let session: Stripe.Checkout.Session | null = null;

    if (event.type.startsWith("checkout.session.")) {
      session = event.data.object as Stripe.Checkout.Session;
    } else if (event.type === "payment_intent.succeeded") {
      // Buscar la sesión asociada al PaymentIntent para recuperar metadata
      const pi = event.data.object as Stripe.PaymentIntent;
      const sessions = await stripe.checkout.sessions.list({
        payment_intent: pi.id,
        limit: 1,
      });
      session = sessions.data[0] ?? null;
      if (!session) {
        log("warning_no_session_for_pi", { pi: pi.id });
        return new Response(JSON.stringify({ received: true, warning: "no_session_for_pi" }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (!session) {
      return new Response(JSON.stringify({ received: true, warning: "no_session" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const inscripcionId = session.metadata?.inscripcion_id;
    if (!inscripcionId) {
      log("warning_no_inscripcion_id", { session_id: session.id });
      return new Response(JSON.stringify({ received: true, warning: "no_inscripcion_id" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (session.payment_status !== "paid") {
      log("session_not_paid", { session_id: session.id, status: session.payment_status });
      return new Response(JSON.stringify({ received: true, skipped: "not_paid" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const paymentIntentId = typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id ?? null;
    const totalRealCobrado = session.amount_total;

    // Recuperar charge + balance_transaction para conocer monto neto y comisión
    let chargeId: string | null = null;
    let chargeStatus: string | null = null;
    let balanceTxId: string | null = null;
    let stripeFee: number | null = null;
    let netAmount: number | null = null;
    if (paymentIntentId) {
      try {
        const pi = await stripe.paymentIntents.retrieve(paymentIntentId, {
          expand: ["latest_charge.balance_transaction"],
        });
        const charge = pi.latest_charge as Stripe.Charge | null;
        if (charge) {
          chargeId = charge.id;
          chargeStatus = charge.status;
          const bt = charge.balance_transaction as Stripe.BalanceTransaction | null;
          if (bt && typeof bt === "object") {
            balanceTxId = bt.id;
            stripeFee = bt.fee ?? null;
            netAmount = bt.net ?? null;
          }
        }
      } catch (e) {
        log("warning_pi_expand_failed", { msg: e instanceof Error ? e.message : String(e), pi: paymentIntentId });
      }
    }

    log("processing_inscripcion", {
      inscripcion_id: inscripcionId,
      session_id: session.id,
      payment_intent: paymentIntentId,
      amount_total: totalRealCobrado,
    });

    // ── Compra de pollas adicionales (upgrade) ───────────────────────────────
    // No toca el estado ni el total de la inscripción: solo registra su propio
    // ingreso, con referencia única = payment_intent para que dos compras del
    // mismo equipo no se sobreescriban entre sí.
    if (session.metadata?.type === "polla_upgrade") {
      const pollaIds: string[] = (() => {
        try {
          return JSON.parse(session.metadata?.polla_ids || "[]");
        } catch {
          return [];
        }
      })();

      const { data: inscUp } = await supabase
        .from("inscripciones")
        .select("torneo_id, equipo:equipos(nombre)")
        .eq("id", inscripcionId)
        .maybeSingle();

      const { data: pollasUp } = await supabase
        .from("pollas")
        .select("nombre")
        .in("id", pollaIds.length ? pollaIds : ["00000000-0000-0000-0000-000000000000"]);

      const equipoNombreUp = (inscUp?.equipo as any)?.nombre || "";
      const nombresUp = (pollasUp || []).map((p: any) => p.nombre).join(", ");
      const brutoUp = totalRealCobrado ?? 0;
      const netoUp = netAmount ?? brutoUp;

      if (inscUp?.torneo_id && paymentIntentId) {
        const { error: ingUpError } = await supabase.from("ingresos").upsert(
          {
            torneo_id: inscUp.torneo_id,
            tipo: "polla",
            origen: `Pollas: ${nombresUp || "adicionales"}${equipoNombreUp ? ` - ${equipoNombreUp}` : ""}`,
            monto: netoUp,
            monto_bruto: brutoUp,
            stripe_fee: stripeFee,
            monto_neto: netoUp,
            stripe_charge_id: chargeId,
            stripe_balance_transaction_id: balanceTxId,
            stripe_payment_intent_id: paymentIntentId,
            stripe_verified: chargeStatus === "succeeded",
            stripe_verified_at: chargeStatus === "succeeded" ? new Date().toISOString() : null,
            stripe_payout_status: "pending",
            stripe_last_synced_at: new Date().toISOString(),
            referencia: paymentIntentId,
            fecha: new Date().toISOString(),
          },
          { onConflict: "referencia,tipo" }
        );
        if (ingUpError) {
          log("error_upsert_ingreso_upgrade", { msg: ingUpError.message, inscripcion_id: inscripcionId });
        } else {
          log("ingreso_upgrade_upserted", { inscripcion_id: inscripcionId, bruto: brutoUp, neto: netoUp });
        }
      }

      return new Response(
        JSON.stringify({ received: true, processed: "polla_upgrade", event_id: event.id }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update idempotente robusto: leer estado actual y actualizar solo si hace falta.

    // Evitamos .or() con valores que pueden romper el parser de PostgREST (mismo bug
    // que tenía verificar-pago con "column inscripciones.estado_pago does not exist").
    const { data: current, error: readError } = await supabase
      .from("inscripciones")
      .select("id, estado_pago, referencia")
      .eq("id", inscripcionId)
      .maybeSingle();

    if (readError) {
      log("error_read_inscripcion", { msg: readError.message, inscripcion_id: inscripcionId });
      throw readError;
    }

    if (!current) {
      log("warning_inscripcion_not_found", { inscripcion_id: inscripcionId });
      return new Response(
        JSON.stringify({ received: true, warning: "inscripcion_not_found" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const needsUpdate =
      current.estado_pago !== "PAGADO" ||
      (paymentIntentId && current.referencia !== paymentIntentId);

    let updRowsCount = 0;
    if (needsUpdate) {
      const { data: updRows, error: updError } = await supabase
        .from("inscripciones")
        .update({
          estado_pago: "PAGADO",
          referencia: paymentIntentId ?? current.referencia,
          total: totalRealCobrado ?? undefined,
          updated_at: new Date().toISOString(),
        })
        .eq("id", inscripcionId)
        .select("id");

      if (updError) {
        log("error_update_inscripcion", { msg: updError.message, inscripcion_id: inscripcionId });
        throw updError;
      }
      updRowsCount = updRows?.length ?? 0;
    }
    log("update_result", { rows: updRowsCount, inscripcion_id: inscripcionId, needed: needsUpdate });

    // Activar pollas incluidas en la inscripción solo tras confirmar el cobro
    const { error: pollasActError } = await supabase
      .from("inscripcion_pollas")
      .update({ estado: "activa" })
      .eq("inscripcion_id", inscripcionId)
      .eq("estado", "pendiente_revision")
      .is("comprobante_url", null);
    if (pollasActError) {
      log("error_activar_pollas", { msg: pollasActError.message, inscripcion_id: inscripcionId });
    }



    // Obtener torneo + equipo
    const { data: insc, error: inscError } = await supabase
      .from("inscripciones")
      .select("torneo_id, total, equipo:equipos(nombre)")
      .eq("id", inscripcionId)
      .single();

    if (inscError || !insc) {
      log("error_fetch_inscripcion", { msg: inscError?.message, inscripcion_id: inscripcionId });
    } else if (insc.torneo_id) {
      const bruto = totalRealCobrado ?? insc.total;
      const neto = netAmount ?? bruto;
      const equipoNombre = (insc.equipo as any)?.nombre || "";
      const origenLabel = equipoNombre ? `Inscripción - ${equipoNombre}` : "Stripe";
      const { error: ingError } = await supabase.from("ingresos").upsert(
        {
          torneo_id: insc.torneo_id,
          tipo: "inscripcion",
          origen: origenLabel,
          monto: neto, // monto que efectivamente cae a la cuenta
          monto_bruto: bruto,
          stripe_fee: stripeFee,
          monto_neto: neto,
          stripe_charge_id: chargeId,
          stripe_balance_transaction_id: balanceTxId,
          stripe_payment_intent_id: paymentIntentId,
          stripe_verified: chargeStatus === "succeeded",
          stripe_verified_at: chargeStatus === "succeeded" ? new Date().toISOString() : null,
          stripe_payout_status: "pending",
          stripe_last_synced_at: new Date().toISOString(),
          referencia: inscripcionId,
          fecha: new Date().toISOString(),
        },
        { onConflict: "referencia,tipo" }
      );
      if (ingError) {
        log("error_upsert_ingreso", { msg: ingError.message, inscripcion_id: inscripcionId });
      } else {
        log("ingreso_upserted", { inscripcion_id: inscripcionId, bruto, neto, fee: stripeFee });
      }
    }

    log("processed_ok", { inscripcion_id: inscripcionId, event_id: event.id });

    return new Response(
      JSON.stringify({ received: true, processed: inscripcionId, event_id: event.id }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error desconocido";
    log("error_processing", { msg });
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
