import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

type Reason = "duplicate" | "fraudulent" | "requested_by_customer";

interface ReqBody {
  payment_intent: string;
  reason: Reason;
  motivo_interno: string;
  inscripcion_id?: string;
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

    // Verificar rol ADMIN o FINANZAS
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

    const body = (await req.json()) as ReqBody;
    if (
      !body.payment_intent ||
      !body.reason ||
      !body.motivo_interno ||
      body.motivo_interno.trim().length < 5
    ) {
      return new Response(
        JSON.stringify({
          error:
            "Faltan campos: payment_intent, reason y motivo_interno (mín 5 caracteres) son requeridos",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    if (
      !["duplicate", "fraudulent", "requested_by_customer"].includes(
        body.reason,
      )
    ) {
      return new Response(JSON.stringify({ error: "reason inválido" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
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

    // Crear reembolso en Stripe
    const refund = await stripe.refunds.create({
      payment_intent: body.payment_intent,
      reason: body.reason,
    });

    if (refund.status === "failed") {
      return new Response(
        JSON.stringify({
          error: `Reembolso falló en Stripe: ${refund.failure_reason || "desconocido"}`,
        }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    let equipoNombre: string | null = null;

    // Si viene inscripcion_id → marcar como RECHAZADO + traer nombre equipo
    if (body.inscripcion_id) {
      const { data: insc } = await admin
        .from("inscripciones")
        .select("id, equipo_id, equipos(nombre)")
        .eq("id", body.inscripcion_id)
        .maybeSingle();
      equipoNombre = (insc as any)?.equipos?.nombre ?? null;

      const motivoCompleto = `Reembolsado (${refund.id}). ${body.motivo_interno}`;
      await admin
        .from("inscripciones")
        .update({
          estado_pago: "RECHAZADO",
          motivo_rechazo: motivoCompleto,
          updated_at: new Date().toISOString(),
        })
        .eq("id", body.inscripcion_id);
    }

    // Marcar ingresos asociados como reembolsados (soft-delete)
    await admin
      .from("ingresos")
      .update({ reembolsado_at: new Date().toISOString() })
      .eq("referencia", body.payment_intent)
      .is("reembolsado_at", null);

    // Insertar registro de auditoría
    const { data: logRow, error: logErr } = await admin
      .from("reembolsos_log")
      .insert({
        payment_intent: body.payment_intent,
        refund_id: refund.id,
        monto: refund.amount,
        inscripcion_id: body.inscripcion_id ?? null,
        equipo_nombre: equipoNombre,
        motivo: body.motivo_interno,
        reason_stripe: body.reason,
        procesado_por: userId,
        status: refund.status ?? "pending",
      })
      .select()
      .single();

    if (logErr) {
      console.error("Error guardando log de reembolso:", logErr);
    }

    return new Response(
      JSON.stringify({
        success: true,
        refund_id: refund.id,
        amount: refund.amount,
        status: refund.status,
        log_id: logRow?.id ?? null,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error desconocido";
    console.error("stripe-refund error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
