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

  // Validar que el caller sea ADMIN o FINANZAS
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: `Bearer ${token}` } } },
    );
    const { data: userData } = await userClient.auth.getUser(token);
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

  // Buscar ingresos tipo inscripcion con datos Stripe pendientes de payout final
  // Incluye: payout_status null/pending/in_transit, O sin charge_id (necesita backfill).
  const { data: ingresos, error: ingErr } = await supabase
    .from("ingresos")
    .select(
      "id, referencia, stripe_charge_id, stripe_balance_transaction_id, stripe_payment_intent_id, stripe_payout_status, monto, monto_bruto",
    )
    .eq("tipo", "inscripcion")
    .order("fecha", { ascending: false })
    .limit(500);

  if (ingErr) {
    log("error_query_ingresos", { msg: ingErr.message });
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
      let needsCharge = !chargeId || !btId;

      // Backfill: buscar PI por referencia (inscripcion_id en metadata)
      if (needsCharge) {
        const sessions = await stripe.checkout.sessions.list({ limit: 5 });
        // Más eficiente: buscar por inscripcion_id en metadata via search
        const searchRes = await stripe.checkout.sessions.search({
          query: `metadata['inscripcion_id']:'${ing.referencia}'`,
          limit: 1,
        }).catch(() => null);
        const session = searchRes?.data?.[0] ?? null;
        if (session?.payment_intent) {
          piId = typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent.id;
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
        }
        if (chargeId) backfilled++;
      }

      // Consultar payout status
      let payoutId: string | null = null;
      let payoutStatus: string | null = "pending";
      let arrivalDate: string | null = null;

      if (btId) {
        const bt = await stripe.balanceTransactions.retrieve(btId);
        // bt.source es el charge; payout aparece cuando ya fue agrupado
        // bt.status: 'available' o 'pending'
        if (bt.status === "pending") {
          payoutStatus = "pending";
        }
        // Buscar payout asociado: listar payouts con este bt
        // No hay relación directa; usamos balance history list with payout filter:
        const list = await stripe.balanceTransactions.list({
          payout: undefined,
          limit: 1,
        }).catch(() => null);
        // En vez de eso: usamos el endpoint inverso: list payouts y filtrar bt.
        // Aproximación: pedir el payout directamente desde el bt si está disponible.
        // (Stripe expone bt.source.payout solo en algunos casos; aquí usamos search)
        // Estrategia: buscar payouts recientes y revisar sus balance_transactions.
        // Para evitar costo alto, aceptamos: si bt.status='available' pero no encontramos payout, marcamos in_transit.
        if (bt.status === "available") {
          payoutStatus = "in_transit";
        }
        // Intento directo: Stripe permite list balance_transactions filtrando por payout,
        // pero necesitamos el payout. Buscamos en payouts del último mes.
        const since = Math.floor(Date.now() / 1000) - 60 * 24 * 60 * 60;
        const payouts = await stripe.payouts.list({
          limit: 50,
          arrival_date: { gte: since },
        });
        for (const p of payouts.data) {
          const txs = await stripe.balanceTransactions.list({
            payout: p.id,
            limit: 100,
          });
          if (txs.data.some((t) => t.id === btId)) {
            payoutId = p.id;
            payoutStatus = p.status; // paid | pending | in_transit | canceled | failed
            arrivalDate = p.arrival_date
              ? new Date(p.arrival_date * 1000).toISOString().slice(0, 10)
              : null;
            break;
          }
        }
      }

      const updatePayload: Record<string, unknown> = {
        stripe_last_synced_at: new Date().toISOString(),
      };
      if (chargeId) updatePayload.stripe_charge_id = chargeId;
      if (btId) updatePayload.stripe_balance_transaction_id = btId;
      if (piId) updatePayload.stripe_payment_intent_id = piId;
      if (stripeFee !== null) updatePayload.stripe_fee = stripeFee;
      if (netAmount !== null) {
        updatePayload.monto_neto = netAmount;
        updatePayload.monto = netAmount; // KPIs usan neto
      }
      if (bruto !== null) updatePayload.monto_bruto = bruto;
      if (chargeStatus === "succeeded") {
        updatePayload.stripe_verified = true;
        updatePayload.stripe_verified_at = new Date().toISOString();
      }
      if (payoutId) updatePayload.stripe_payout_id = payoutId;
      if (payoutStatus) updatePayload.stripe_payout_status = payoutStatus;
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
    JSON.stringify({ ok: true, processed: ingresos?.length ?? 0, updated, backfilled, errors }),
    { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
