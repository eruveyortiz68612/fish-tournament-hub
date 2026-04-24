import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ChargeInfo {
  pi: string;
  status: string; // succeeded | processing | requires_action | requires_payment_method | requires_confirmation | canceled | failed
  created: number;
  amount: number; // gross
  net: number | null;
  fee: number | null;
  last_payment_error: { code: string | null; message: string | null } | null;
  disputed: boolean;
  refunded: boolean;
  amount_refunded: number;
  payout: {
    id: string | null;
    status: string | null; // paid | pending | in_transit | failed | canceled
    arrival_date: string | null; // ISO date
    failure_message: string | null;
  };
}

interface PayoutGroup {
  id: string;
  arrival_date: string; // ISO
  status: string;
  amount: number;
  currency: string;
  failure_message: string | null;
  charges: Array<{ pi: string; gross: number; net: number; fee: number }>;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims(token);
    if (claimsErr || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claimsData.claims.sub;

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const hasAccess = (roles || []).some(
      (r: any) => r.role === "FINANZAS" || r.role === "ADMIN"
    );
    if (!hasAccess) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    // Default: últimos 120 días
    const now = Math.floor(Date.now() / 1000);
    const defaultFrom = now - 120 * 24 * 60 * 60;
    const fromTs: number = typeof body?.from === "number" ? body.from : defaultFrom;
    const toTs: number = typeof body?.to === "number" ? body.to : now;

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      return new Response(JSON.stringify({ error: "Stripe not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // 1. Listar TODOS los PaymentIntents en el rango (paginar)
    const piMap = new Map<string, ChargeInfo>();
    let lastPiId: string | undefined;
    let pagesPi = 0;
    while (pagesPi < 30) {
      const piPage = await stripe.paymentIntents.list({
        limit: 100,
        created: { gte: fromTs, lte: toTs },
        starting_after: lastPiId,
      });
      for (const pi of piPage.data) {
        const lastErr = (pi as any).last_payment_error;
        piMap.set(pi.id, {
          pi: pi.id,
          status: pi.status,
          created: pi.created,
          amount: pi.amount,
          net: null,
          fee: null,
          last_payment_error: lastErr
            ? { code: lastErr.code || null, message: lastErr.message || null }
            : null,
          disputed: false,
          refunded: false,
          amount_refunded: 0,
          payout: {
            id: null,
            status: null,
            arrival_date: null,
            failure_message: null,
          },
        });
      }
      if (!piPage.has_more) break;
      lastPiId = piPage.data[piPage.data.length - 1]?.id;
      pagesPi++;
    }

    // 2. Listar charges en el rango para detectar disputes/refunds y enlazar PIs no listados
    let lastChargeId: string | undefined;
    let pagesCh = 0;
    while (pagesCh < 30) {
      const chPage = await stripe.charges.list({
        limit: 100,
        created: { gte: fromTs, lte: toTs },
        starting_after: lastChargeId,
      });
      for (const ch of chPage.data) {
        const piId = typeof ch.payment_intent === "string" ? ch.payment_intent : ch.payment_intent?.id;
        if (!piId) continue;
        let entry = piMap.get(piId);
        if (!entry) {
          entry = {
            pi: piId,
            status: ch.status === "succeeded" ? "succeeded" : ch.status === "failed" ? "failed" : "processing",
            created: ch.created,
            amount: ch.amount,
            net: null,
            fee: null,
            last_payment_error: ch.failure_message
              ? { code: ch.failure_code || null, message: ch.failure_message }
              : null,
            disputed: false,
            refunded: false,
            amount_refunded: 0,
            payout: { id: null, status: null, arrival_date: null, failure_message: null },
          };
          piMap.set(piId, entry);
        }
        if (ch.disputed) entry.disputed = true;
        if (ch.refunded) entry.refunded = true;
        if (ch.amount_refunded > entry.amount_refunded) entry.amount_refunded = ch.amount_refunded;
      }
      if (!chPage.has_more) break;
      lastChargeId = chPage.data[chPage.data.length - 1]?.id;
      pagesCh++;
    }

    // 3. Listar balanceTransactions tipo charge (para net/fee/payout) y refund (para amount_refunded)
    const btCharges: any[] = [];
    let lastBtId: string | undefined;
    let pagesBt = 0;
    while (pagesBt < 40) {
      const btPage = await stripe.balanceTransactions.list({
        limit: 100,
        created: { gte: fromTs, lte: toTs },
        starting_after: lastBtId,
      });
      for (const bt of btPage.data) {
        if (bt.type === "charge" || bt.type === "payment") {
          btCharges.push(bt);
        }
      }
      if (!btPage.has_more) break;
      lastBtId = btPage.data[btPage.data.length - 1]?.id;
      pagesBt++;
    }

    // 4. Para cada bt charge: obtener el charge para llegar al PI
    // Usamos bt.source (charge id), expandimos en bulk con charges.retrieve
    const chargeIdSet = new Set<string>();
    const btBySource = new Map<string, any>();
    for (const bt of btCharges) {
      const src = typeof bt.source === "string" ? bt.source : bt.source?.id;
      if (src && typeof src === "string" && (src.startsWith("ch_") || src.startsWith("py_"))) {
        chargeIdSet.add(src);
        btBySource.set(src, bt);
      }
    }

    // Resolver charges en lotes (los que ya conocemos por la lista de charges - reutilizar)
    // Para reducir API calls, llamamos charges.retrieve solo si no aparece en piMap por otra vía.
    // Para simplificar, recorremos chargeIdSet y consultamos charge por charge en paralelo (lotes de 10).
    const chargeIds = Array.from(chargeIdSet);
    const chargeIdToPi = new Map<string, string>();
    const concurrency = 10;
    for (let i = 0; i < chargeIds.length; i += concurrency) {
      const batch = chargeIds.slice(i, i + concurrency);
      const results = await Promise.all(
        batch.map((id) =>
          stripe.charges.retrieve(id).catch(() => null)
        )
      );
      results.forEach((ch, idx) => {
        if (!ch) return;
        const piId = typeof ch.payment_intent === "string" ? ch.payment_intent : ch.payment_intent?.id;
        if (piId) chargeIdToPi.set(batch[idx], piId);
      });
    }

    // 5. Aplicar net/fee/payout a piMap usando bt
    for (const [chargeId, bt] of btBySource.entries()) {
      const piId = chargeIdToPi.get(chargeId);
      if (!piId) continue;
      const entry = piMap.get(piId);
      if (!entry) continue;
      entry.net = bt.net;
      entry.fee = bt.fee;
      // payout enlazado al bt
      const payoutId = typeof bt.payout === "string" ? bt.payout : bt.payout?.id || null;
      if (payoutId) {
        entry.payout.id = payoutId;
        // Si bt.status === 'available' significa que ya está pagado o en ruta a pagar
      }
    }

    // 6. Obtener payouts y enriquecer
    const payoutIds = new Set<string>();
    for (const e of piMap.values()) {
      if (e.payout.id) payoutIds.add(e.payout.id);
    }
    const payoutMap = new Map<string, any>();
    const payoutIdArr = Array.from(payoutIds);
    for (let i = 0; i < payoutIdArr.length; i += concurrency) {
      const batch = payoutIdArr.slice(i, i + concurrency);
      const results = await Promise.all(
        batch.map((id) => stripe.payouts.retrieve(id).catch(() => null))
      );
      results.forEach((po) => {
        if (po) payoutMap.set(po.id, po);
      });
    }

    for (const e of piMap.values()) {
      if (e.payout.id) {
        const po = payoutMap.get(e.payout.id);
        if (po) {
          e.payout.status = po.status;
          e.payout.arrival_date = po.arrival_date
            ? new Date(po.arrival_date * 1000).toISOString()
            : null;
          e.payout.failure_message = po.failure_message || null;
        }
      }
    }

    // 7. Construir grupos por payout
    const groupMap = new Map<string, PayoutGroup>();
    const unassigned: PayoutGroup = {
      id: "unassigned",
      arrival_date: "",
      status: "unassigned",
      amount: 0,
      currency: "mxn",
      failure_message: null,
      charges: [],
    };

    for (const e of piMap.values()) {
      // Solo considerar succeeded para los grupos de payout
      if (e.status !== "succeeded" || e.net == null) continue;
      if (e.payout.id) {
        let g = groupMap.get(e.payout.id);
        if (!g) {
          const po = payoutMap.get(e.payout.id);
          g = {
            id: e.payout.id,
            arrival_date: e.payout.arrival_date || "",
            status: e.payout.status || "unknown",
            amount: po?.amount || 0,
            currency: po?.currency || "mxn",
            failure_message: e.payout.failure_message,
            charges: [],
          };
          groupMap.set(e.payout.id, g);
        }
        g.charges.push({
          pi: e.pi,
          gross: e.amount,
          net: e.net,
          fee: e.fee || 0,
        });
      } else {
        unassigned.charges.push({
          pi: e.pi,
          gross: e.amount,
          net: e.net,
          fee: e.fee || 0,
        });
        unassigned.amount += e.net;
      }
    }

    const payouts = Array.from(groupMap.values()).sort((a, b) =>
      (b.arrival_date || "").localeCompare(a.arrival_date || "")
    );

    // 8. Resumen
    let paid = 0;
    let in_transit = 0;
    let pending_no_payout = 0;
    for (const g of payouts) {
      const groupNet = g.charges.reduce((s, c) => s + c.net, 0);
      if (g.status === "paid") paid += groupNet;
      else if (g.status === "in_transit" || g.status === "pending") in_transit += groupNet;
    }
    pending_no_payout = unassigned.amount;

    // 9. problem_charges
    const FAILED_PI = ["failed", "canceled", "requires_action", "requires_payment_method"];
    const problem_charges = Array.from(piMap.values())
      .filter(
        (e) =>
          FAILED_PI.includes(e.status) ||
          e.disputed ||
          e.payout.status === "failed" ||
          e.payout.status === "canceled"
      )
      .map((e) => ({
        pi: e.pi,
        status: e.status,
        disputed: e.disputed,
        payout_status: e.payout.status,
        last_payment_error: e.last_payment_error,
        amount: e.amount,
      }));

    return new Response(
      JSON.stringify({
        from: fromTs,
        to: toTs,
        currency: "mxn",
        charges: Array.from(piMap.values()),
        payouts,
        unassigned,
        problem_charges,
        summary: {
          paid,
          in_transit,
          pending_no_payout,
          total_net: paid + in_transit + pending_no_payout,
          count_charges: piMap.size,
          count_payouts: payouts.length,
          count_problems: problem_charges.length,
        },
        fetched_at: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (err: any) {
    console.error("[stripe-payouts-summary] error", err);
    return new Response(
      JSON.stringify({ error: err?.message || "Internal error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
