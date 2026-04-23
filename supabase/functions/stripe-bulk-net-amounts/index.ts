import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface NetResult {
  pi: string;
  charge_status: string | null;
  net_amount: number | null;
  fee_amount: number | null;
  payout_status: string | null;
  payout_paid: boolean;
  available: boolean;
  error?: string;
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

    // Verificar rol FINANZAS o ADMIN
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
    const piList: string[] = Array.isArray(body?.payment_intents)
      ? body.payment_intents.filter(
          (s: any) => typeof s === "string" && s.startsWith("pi_")
        )
      : [];

    if (piList.length === 0) {
      return new Response(JSON.stringify({ results: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const stripeKey =
      Deno.env.get("STRIPE_SECRET_KEY") || Deno.env.get("Stripe_secret_live");
    if (!stripeKey) throw new Error("Missing Stripe key");

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Procesar en paralelo con un límite de concurrencia
    const concurrency = 6;
    const results: NetResult[] = [];
    let idx = 0;
    async function worker() {
      while (idx < piList.length) {
        const myIdx = idx++;
        const pi = piList[myIdx];
        try {
          const intent = await stripe.paymentIntents.retrieve(pi, {
            expand: ["latest_charge.balance_transaction"],
          });
          const charge: any = intent.latest_charge;
          const bt: any = charge?.balance_transaction;
          let payoutStatus: string | null = null;
          let payoutPaid = false;
          if (bt?.status === "available") {
            payoutPaid = true;
            payoutStatus = "paid";
          } else if (bt?.status) {
            payoutStatus = bt.status; // 'pending'
          }
          results[myIdx] = {
            pi,
            charge_status: charge?.status ?? null,
            net_amount: typeof bt?.net === "number" ? bt.net : null,
            fee_amount: typeof bt?.fee === "number" ? bt.fee : null,
            payout_status: payoutStatus,
            payout_paid: payoutPaid,
            available: bt?.status === "available",
          };
        } catch (e: any) {
          results[myIdx] = {
            pi,
            charge_status: null,
            net_amount: null,
            fee_amount: null,
            payout_status: null,
            payout_paid: false,
            available: false,
            error: e?.message || "stripe_error",
          };
        }
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(concurrency, piList.length) }, () => worker())
    );

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error?.message || "Internal error" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
