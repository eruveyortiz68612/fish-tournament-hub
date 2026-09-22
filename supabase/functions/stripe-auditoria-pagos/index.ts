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
    console.log(`[stripe-auditoria-pagos] ${stage} ${JSON.stringify(data)}`);
  } catch {
    console.log(`[stripe-auditoria-pagos] ${stage}`);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey);

  // Auth: ADMIN / FINANZAS, o llamada interna con service role
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace("Bearer ", "").trim();
  let allowed = token.length > 0 && token === serviceKey;
  if (!allowed) {
    try {
      const { data: userData } = await supabase.auth.getUser(token);
      const uid = userData.user?.id;
      if (uid) {
        const { data: roles } = await supabase
          .from("user_roles").select("role").eq("user_id", uid);
        allowed = (roles ?? []).some((r: { role: string }) =>
          r.role === "ADMIN" || r.role === "FINANZAS"
        );
      }
    } catch (_e) {
      allowed = false;
    }
  }
  if (!allowed) {
    return new Response(JSON.stringify({ error: "forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let desde = "2026-08-01";
  try {
    const body = await req.json();
    if (typeof body?.desde === "string") desde = body.desde;
  } catch (_e) { /* body opcional */ }
  const createdGte = Math.floor(new Date(`${desde}T00:00:00Z`).getTime() / 1000);

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  // 1) Todos los cobros de Stripe desde la fecha
  const charges: Stripe.Charge[] = [];
  let starting_after: string | undefined;
  for (let page = 0; page < 10; page++) {
    const list = await stripe.charges.list({
      limit: 100,
      created: { gte: createdGte },
      starting_after,
      expand: ["data.balance_transaction"],
    });
    charges.push(...list.data);
    if (!list.has_more) break;
    starting_after = list.data[list.data.length - 1]?.id;
  }
  log("charges_fetched", { count: charges.length, desde });

  // 2) Ingresos ya registrados (referencias y PIs conocidos)
  const { data: ingresos } = await supabase
    .from("ingresos")
    .select("id, tipo, origen, monto, referencia, stripe_payment_intent_id");
  const knownPis = new Set<string>();
  for (const i of ingresos ?? []) {
    if (i.stripe_payment_intent_id) knownPis.add(i.stripe_payment_intent_id);
    if (typeof i.referencia === "string" && i.referencia.startsWith("pi_")) {
      knownPis.add(i.referencia);
    }
  }

  // 3) Inscripciones (para resolver equipo y PI de inscripción)
  const { data: inscripciones } = await supabase
    .from("inscripciones")
    .select("id, referencia, estado_pago, equipo:equipos(nombre)");
  const inscByPi = new Map<string, { id: string; equipo: string }>();
  const inscById = new Map<string, { id: string; equipo: string }>();
  for (const i of inscripciones ?? []) {
    const equipo = (i.equipo as { nombre?: string } | null)?.nombre ?? "";
    inscById.set(i.id, { id: i.id, equipo });
    if (typeof i.referencia === "string" && i.referencia.startsWith("pi_")) {
      inscByPi.set(i.referencia, { id: i.id, equipo });
    }
  }
  const inscIdsRegistrados = new Set(
    (ingresos ?? [])
      .filter((i) => i.tipo === "inscripcion" && typeof i.referencia === "string")
      .map((i) => i.referencia as string),
  );

  let brutoTotal = 0, feeTotal = 0, netoTotal = 0, reembolsadoTotal = 0;
  const detalle: Record<string, unknown>[] = [];
  const faltantes: Record<string, unknown>[] = [];

  for (const ch of charges) {
    if (ch.status !== "succeeded") continue;
    const piId = typeof ch.payment_intent === "string"
      ? ch.payment_intent
      : ch.payment_intent?.id ?? null;
    const bt = ch.balance_transaction as Stripe.BalanceTransaction | null;
    const fee = bt && typeof bt === "object" ? bt.fee : 0;
    const net = bt && typeof bt === "object" ? bt.net : ch.amount;

    brutoTotal += ch.amount;
    feeTotal += fee;
    netoTotal += net;
    reembolsadoTotal += ch.amount_refunded ?? 0;

    // Metadata: del charge o del PI (checkout guarda metadata en la sesión y el PI)
    let meta: Record<string, string> = { ...(ch.metadata ?? {}) };
    if (piId && (!meta.inscripcion_id || !meta.type)) {
      try {
        const pi = await stripe.paymentIntents.retrieve(piId);
        meta = { ...(pi.metadata ?? {}), ...meta };
        if (!meta.inscripcion_id) {
          const sessions = await stripe.checkout.sessions.list({
            payment_intent: piId,
            limit: 1,
          });
          const s = sessions.data[0];
          if (s?.metadata) meta = { ...s.metadata, ...meta };
        }
      } catch (e) {
        log("meta_lookup_failed", {
          pi: piId,
          msg: e instanceof Error ? e.message : String(e),
        });
      }
    }

    const inscripcionId = meta.inscripcion_id ?? null;
    const equipo = inscripcionId
      ? inscById.get(inscripcionId)?.equipo ?? null
      : (piId ? inscByPi.get(piId)?.equipo ?? null : null);
    const tipo = meta.type === "polla_upgrade" ? "polla" : "inscripcion";

    const registrado = (piId && knownPis.has(piId)) ||
      (tipo === "inscripcion" && inscripcionId &&
        inscIdsRegistrados.has(inscripcionId));

    const fila = {
      charge_id: ch.id,
      payment_intent: piId,
      fecha: new Date(ch.created * 1000).toISOString(),
      bruto: ch.amount,
      fee,
      neto: net,
      reembolsado: ch.amount_refunded ?? 0,
      marca: ch.payment_method_details?.card?.brand ?? null,
      tipo,
      inscripcion_id: inscripcionId,
      equipo,
      registrado: !!registrado,
    };
    detalle.push(fila);
    if (!registrado) faltantes.push(fila);
  }

  const result = {
    ok: true,
    desde,
    cobros: detalle.length,
    bruto_total: brutoTotal,
    fee_total: feeTotal,
    neto_total: netoTotal,
    reembolsado_total: reembolsadoTotal,
    faltantes_count: faltantes.length,
    faltantes_neto: faltantes.reduce((a, f) => a + (f.neto as number), 0),
    faltantes,
    detalle,
  };
  log("done", {
    cobros: result.cobros,
    faltantes: result.faltantes_count,
    neto: result.neto_total,
  });

  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
