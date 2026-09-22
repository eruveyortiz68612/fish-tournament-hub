import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function log(stage: string, data: Record<string, unknown> = {}) {
  try {
    console.log(`[stripe-payout-sync] ${stage} ${JSON.stringify(data)}`);
  } catch {
    console.log(`[stripe-payout-sync] ${stage}`);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  // Auth: ADMIN o FINANZAS
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    const { data: userData } = await supabase.auth.getUser(token);
    const uid = userData.user?.id;
    if (!uid) throw new Error("not_authenticated");
    const { data: roles } = await supabase
      .from("user_roles").select("role").eq("user_id", uid);
    const allowed = (roles ?? []).some((r: any) =>
      r.role === "ADMIN" || r.role === "FINANZAS"
    );
    if (!allowed) throw new Error("forbidden");
  } catch (e) {
    log("auth_failed", { msg: e instanceof Error ? e.message : String(e) });
    return new Response(JSON.stringify({ error: "forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // 1) Pre-cargar payouts -> bt_id (últimos 90 días)
  const btToPayout = new Map<
    string,
    { payoutId: string; status: string; arrival: string | null }
  >();
  try {
    const since = Math.floor(Date.now() / 1000) - 90 * 24 * 60 * 60;
    let starting_after: string | undefined;
    for (let page = 0; page < 5; page++) {
      const payouts = await stripe.payouts.list({
        limit: 100,
        arrival_date: { gte: since },
        starting_after,
      });
      for (const p of payouts.data) {
        const arrival = p.arrival_date
          ? new Date(p.arrival_date * 1000).toISOString().slice(0, 10)
          : null;
        const txs = await stripe.balanceTransactions.list({
          payout: p.id,
          limit: 100,
        });
        for (const t of txs.data) {
          btToPayout.set(t.id, { payoutId: p.id, status: p.status, arrival });
        }
      }
      if (!payouts.has_more) break;
      starting_after = payouts.data[payouts.data.length - 1]?.id;
    }
  } catch (e) {
    log("warning_payouts_preload_failed", {
      msg: e instanceof Error ? e.message : String(e),
    });
  }
  log("payouts_preloaded", { bt_count: btToPayout.size });

  // 2) Traer ingresos de tipo inscripcion + JOIN a inscripciones para conocer
  // metodo_pago y la referencia (que para Stripe contiene el pi_*).
  const { data: ingresos, error: ingErr } = await supabase
    .from("ingresos")
    .select("id, referencia, stripe_payment_intent_id, monto, tipo")
    .in("tipo", ["inscripcion", "polla"])
    .order("fecha", { ascending: false })
    .limit(1000);

  if (ingErr) {
    return new Response(JSON.stringify({ error: ingErr.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Mapear inscripcion_id -> {metodo_pago, referencia(pi_*)} en una sola query
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const inscIds = Array.from(
    new Set(
      (ingresos ?? [])
        .map((i) => i.referencia)
        .filter((r): r is string => typeof r === "string" && uuidRe.test(r)),
    ),
  );

  const inscMap = new Map<
    string,
    { metodo_pago: string | null; referencia: string | null }
  >();
  if (inscIds.length > 0) {
    const { data: inscs, error: inscErr } = await supabase
      .from("inscripciones")
      .select("id, metodo_pago, referencia")
      .in("id", inscIds);
    if (inscErr) log("inscripciones_query_error", { msg: inscErr.message });
    for (const i of inscs ?? []) {
      inscMap.set(i.id, {
        metodo_pago: (i as any).metodo_pago,
        referencia: (i as any).referencia,
      });
    }
  }

  log("ingresos_fetched", {
    count: ingresos?.length ?? 0,
    inscripciones_mapped: inscMap.size,
  });

  let updated = 0;
  let skippedManual = 0;
  let noPi = 0;
  let errors = 0;

  for (const ing of ingresos ?? []) {
    try {
      // Los renglones de pollas sólo se sincronizan cuando su referencia es un
      // cobro real de Stripe (pi_*). Si apuntan a una inscripción, el cobro de
      // Stripe corresponde a OTRO concepto y no debe tocarse.
      if (
        ing.tipo === "polla" &&
        !(typeof ing.referencia === "string" && ing.referencia.startsWith("pi_"))
      ) {
        skippedManual++;
        continue;
      }

      const insc = ing.referencia ? inscMap.get(ing.referencia) : undefined;

      // Sólo procesar pagos Stripe
      if (insc && insc.metodo_pago && insc.metodo_pago !== "stripe") {
        skippedManual++;
        continue;
      }

      // Resolver el PaymentIntent ID
      let piId: string | null = ing.stripe_payment_intent_id ?? null;
      if (!piId && insc?.referencia?.startsWith("pi_")) {
        piId = insc.referencia;
      }
      // Ingresos de pollas guardan el pi_* directamente en referencia
      if (!piId && typeof ing.referencia === "string" && ing.referencia.startsWith("pi_")) {
        piId = ing.referencia;
      }
      if (!piId) {
        noPi++;
        continue;
      }

      // Retrieve directo (lo más confiable)
      const pi = await stripe.paymentIntents.retrieve(piId, {
        expand: ["latest_charge.balance_transaction"],
      });

      const charge = pi.latest_charge as Stripe.Charge | null;
      if (!charge || typeof charge !== "object") {
        noPi++;
        continue;
      }
      const bt = charge.balance_transaction as Stripe.BalanceTransaction | null;

      const stripeFee = bt && typeof bt === "object" ? bt.fee : null;
      const netAmount = bt && typeof bt === "object" ? bt.net : null;
      const btId = bt && typeof bt === "object" ? bt.id : null;
      const bruto = charge.amount ?? pi.amount;
      const verified = charge.status === "succeeded";

      // Resolver payout
      let payoutId: string | null = null;
      let payoutStatus: string = "pending";
      let arrivalDate: string | null = null;
      if (btId) {
        const m = btToPayout.get(btId);
        if (m) {
          payoutId = m.payoutId;
          payoutStatus = m.status;
          arrivalDate = m.arrival;
        }
      }

      const updatePayload: Record<string, unknown> = {
        stripe_payment_intent_id: piId,
        stripe_charge_id: charge.id,
        stripe_balance_transaction_id: btId,
        stripe_fee: stripeFee,
        monto_bruto: bruto,
        monto_neto: netAmount,
        monto: netAmount ?? bruto,
        stripe_verified: verified,
        stripe_verified_at: verified ? new Date().toISOString() : null,
        stripe_payout_status: payoutStatus,
        stripe_payout_id: payoutId,
        stripe_payout_arrival_date: arrivalDate,
        stripe_last_synced_at: new Date().toISOString(),
      };

      const { error: upErr } = await supabase
        .from("ingresos").update(updatePayload).eq("id", ing.id);
      if (upErr) throw upErr;
      updated++;
    } catch (e) {
      errors++;
      log("error_processing", {
        ingreso_id: ing.id,
        msg: e instanceof Error ? e.message : String(e),
      });
    }
  }

  const result = {
    ok: true,
    processed: ingresos?.length ?? 0,
    updated,
    skipped_manual: skippedManual,
    no_pi: noPi,
    errors,
    payouts_indexed: btToPayout.size,
  };
  log("done", result);
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
