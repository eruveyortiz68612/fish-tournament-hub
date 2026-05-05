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

  // 1) Pre-cargar payouts -> bt_id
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

  // 2) Pre-cargar PaymentIntents (hasta 1000) y mapear inscripcion_id -> datos
  type PIInfo = {
    piId: string;
    chargeId: string | null;
    chargeStatus: string | null;
    btId: string | null;
    fee: number | null;
    net: number | null;
    bruto: number | null;
  };
  const inscToPI = new Map<string, PIInfo>();
  try {
    let starting_after: string | undefined;
    let withInsc = 0;
    for (let page = 0; page < 10; page++) {
      const pis = await stripe.paymentIntents.list({
        limit: 100,
        starting_after,
        expand: ["data.latest_charge.balance_transaction"],
      });
      for (const pi of pis.data) {
        const inscId = pi.metadata?.inscripcion_id;
        if (!inscId) continue;
        const ch = pi.latest_charge as Stripe.Charge | null;
        const bt = ch && typeof ch === "object"
          ? (ch.balance_transaction as Stripe.BalanceTransaction | null)
          : null;
        inscToPI.set(inscId, {
          piId: pi.id,
          chargeId: ch?.id ?? null,
          chargeStatus: ch?.status ?? null,
          btId: bt && typeof bt === "object" ? bt.id : null,
          fee: bt && typeof bt === "object" ? bt.fee : null,
          net: bt && typeof bt === "object" ? bt.net : null,
          bruto: ch?.amount ?? pi.amount ?? null,
        });
        withInsc++;
      }
      if (!pis.has_more) break;
      starting_after = pis.data[pis.data.length - 1]?.id;
    }
    log("pis_preloaded", { with_inscripcion: withInsc });
  } catch (e) {
    log("warning_pis_preload_failed", {
      msg: e instanceof Error ? e.message : String(e),
    });
  }

  // 3) Procesar ingresos
  const { data: ingresos, error: ingErr } = await supabase
    .from("ingresos")
    .select(
      "id, referencia, stripe_charge_id, stripe_balance_transaction_id, stripe_payment_intent_id, monto, monto_bruto",
    )
    .eq("tipo", "inscripcion")
    .order("fecha", { ascending: false })
    .limit(1000);

  if (ingErr) {
    return new Response(JSON.stringify({ error: ingErr.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  log("ingresos_fetched", { count: ingresos?.length ?? 0 });

  let updated = 0;
  let backfilled = 0;
  let errors = 0;
  let noPiFound = 0;

  for (const ing of ingresos ?? []) {
    try {
      const matched = ing.referencia
        ? inscToPI.get(ing.referencia)
        : undefined;
      if (!matched && !ing.stripe_charge_id) {
        noPiFound++;
        continue;
      }

      const chargeId = matched?.chargeId ?? ing.stripe_charge_id ?? null;
      const btId = matched?.btId ?? ing.stripe_balance_transaction_id ?? null;
      const piId = matched?.piId ?? ing.stripe_payment_intent_id ?? null;
      const stripeFee = matched?.fee ?? null;
      const netAmount = matched?.net ?? null;
      const bruto = matched?.bruto ?? ing.monto_bruto ?? null;
      const chargeStatus = matched?.chargeStatus ?? null;

      let payoutId: string | null = null;
      let payoutStatus = "pending";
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
        stripe_last_synced_at: new Date().toISOString(),
        stripe_payout_status: payoutStatus,
      };
      if (chargeId) updatePayload.stripe_charge_id = chargeId;
      if (btId) updatePayload.stripe_balance_transaction_id = btId;
      if (piId) updatePayload.stripe_payment_intent_id = piId;
      if (stripeFee !== null) updatePayload.stripe_fee = stripeFee;
      if (netAmount !== null) {
        updatePayload.monto_neto = netAmount;
        updatePayload.monto = netAmount;
      }
      if (bruto !== null) updatePayload.monto_bruto = bruto;
      if (chargeStatus === "succeeded") {
        updatePayload.stripe_verified = true;
        updatePayload.stripe_verified_at = new Date().toISOString();
      }
      if (payoutId) updatePayload.stripe_payout_id = payoutId;
      if (arrivalDate) updatePayload.stripe_payout_arrival_date = arrivalDate;

      if (matched) backfilled++;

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
    backfilled,
    no_pi_found: noPiFound,
    errors,
    payouts_indexed: btToPayout.size,
    pis_indexed: inscToPI.size,
  };
  log("done", result);
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
