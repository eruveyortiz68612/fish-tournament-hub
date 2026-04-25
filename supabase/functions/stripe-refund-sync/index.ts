import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface ReqBody {
  refund_id?: string;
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

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: claimsErr } =
      await userClient.auth.getClaims(token);
    if (claimsErr || !claims?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claims.claims.sub;

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: roles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const allowed = roles?.some((r) =>
      ["ADMIN", "FINANZAS"].includes(r.role as string),
    );
    if (!allowed) {
      return new Response(
        JSON.stringify({ error: "Forbidden: requiere rol ADMIN o FINANZAS" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const stripeKey =
      Deno.env.get("STRIPE_SECRET_KEY") || Deno.env.get("Stripe_secret_live");
    if (!stripeKey) {
      return new Response(
        JSON.stringify({ error: "Stripe no configurado" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    const body = req.body ? ((await req.json().catch(() => ({}))) as ReqBody) : {};

    // Determinar qué logs sincronizar
    let query = admin.from("reembolsos_log").select("id, refund_id, status");
    if (body.refund_id) {
      query = query.eq("refund_id", body.refund_id);
    } else {
      query = query.eq("status", "pending");
    }
    const { data: logs, error: logsErr } = await query;
    if (logsErr) throw logsErr;

    let updated = 0;
    const results: Array<{ refund_id: string; old: string; new: string }> = [];

    for (const log of logs || []) {
      try {
        const refund = await stripe.refunds.retrieve(log.refund_id);
        const newStatus = refund.status || "pending";
        if (newStatus !== log.status) {
          const { error: updErr } = await admin
            .from("reembolsos_log")
            .update({ status: newStatus })
            .eq("id", log.id);
          if (!updErr) {
            updated++;
            results.push({
              refund_id: log.refund_id,
              old: log.status,
              new: newStatus,
            });
          }
        }
      } catch (e) {
        console.error(`Error sincronizando ${log.refund_id}:`, e);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        checked: logs?.length ?? 0,
        updated,
        results,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error desconocido";
    console.error("stripe-refund-sync error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
