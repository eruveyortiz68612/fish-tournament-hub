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

  // Validar caller (ADMIN o FINANZAS)
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    const { data: userData } = await supabase.auth.getUser(token);
    const uid = userData.user?.id;
    if (!uid) throw new Error("not_authenticated");
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", uid);
    const allowed = (roles ?? []).some((r) =>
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

  // 1. Pre-cargar mapeo balance_transaction_id -> payout (últimos 60 días)
  const btToPayout = new Map<
    string,
    { payoutId: string; status: string; arrival: string | null }
  >();
  try {
    const since = Math.floor(Date.now() / 1000) - 60 * 24 * 60 * 60;
    let starting_after: string | undefined;
    let pages = 0;
    while (pages < 5) { // hasta 500 payouts
      const payouts = await stripe.payouts.list({
        limit: 100,
        arrival_date: { gte: since },
        starting_after,
      });
      for (const p of payouts.data) {
        const arrival = p.arrival_date
          ? new Date(p.arrival_date * 1000).toISOString().slice(0, 10)
          : null;
        // Listar balance_transactions de este payout
        const txs = await stripe.balanceTransactions.list({
          payout: p.id,
          limit: 100,
        });
        for (const t of txs.data) {
          btToPayout.set(t.id, {
            payoutId: p.id,
            status: p.status,
            arrival,
          });
        }
      }
      if (!payouts.has_more) break;
      starting_after = payouts.data[payouts.data.length - 1]?.id;
      pages++;
    }
  } catch (e) {
    log("warning_payouts_preload_failed", {
      msg: e instanceof Error ? e.message : String(e),
    });
  }
  log("payouts_preloaded", { bt_count: btToPayout.size });

  // 2. Procesar ingresos tipo inscripcion
  const { data: ingresos, error: ingErr } = await supabase
    .from("ingresos")
    .select(
      "id, referencia, stripe_charge_id, stripe_balance_transaction_id, stripe_payment_intent_id, monto, monto_bruto",
    )
    .eq("tipo", "inscripcion")
    .order("fecha", { ascending: false })
    .limit(500);

  if (ingErr) {
    return new Response(JSON.stringify({ error: ingErr.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let updated = 0;
  let backfilled = 0;
  let errors = 0;

  for (const ing of ingresos ?? []) {
    try {
      let chargeId = ing.stripe_charge_id as string | null;
      let btId = ing.stripe_balance_transaction_id as string | null;
      let piId = ing.stripe_payment_intent_id as string | null;
      let stripeFee: number | null = null;
      let netAmount: number | null = null;
      let bruto: number | null = ing.monto_bruto ?? null;
      let chargeStatus: string | null = null;

      // Backfill: buscar PI/charge si falta
      if (!btId || !chargeId) {
        if (!piId) {
          // Buscar checkout session por inscripcion_id
          try {
            const searchRes = await stripe.checkout.sessions.search({
              query: `metadata['inscripcion_id']:'${ing.referencia}'`,
              limit: 1,
            });
            const session = searchRes.data?.[0];
            if (session?.payment_intent) {
              piId = typeof session.payment_intent === "string"
                ? session.payment_intent
                : session.payment_intent.id;
            }
          } catch (_) { /* ignore */ }
        }
        if (piId) {
          const pi = await stripe.paymentIntents.retrieve(piId, {
            expand: ["latest_charge.balance_transaction"],
          });
          const ch = pi.latest_charge as Stripe.Charge | null;
          if (ch) {
            chargeId = ch.id;
            chargeStatus = ch.status;
            const bt = ch.balance_transaction as
              | Stripe.BalanceTransaction
              | null;
            if (bt && typeof bt === "object") {
              btId = bt.id;
              stripeFee = bt.fee;
              netAmount = bt.net;
              bruto = ch.amount;
            }
          }
          if (chargeId) backfilled++;
        }
      }

      // Determinar payout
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

      const { error: upErr } = await supabase
        .from("ingresos")
        .update(updatePayload)
        .eq("id", ing.id);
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

  return new Response(
    JSON.stringify({
      ok: true,
      processed: ingresos?.length ?? 0,
      updated,
      backfilled,
      errors,
      payouts_indexed: btToPayout.size,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
});
