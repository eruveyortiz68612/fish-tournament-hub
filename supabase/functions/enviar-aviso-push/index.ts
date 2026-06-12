// Envía notificaciones Web Push (VAPID) a todos los suscriptores que aplican
// para un aviso publicado. Marca el aviso como push_enviado=true.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import webpush from "https://esm.sh/web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";

// Diagnóstico seguro: solo longitud + prefix, nunca la clave completa
console.log("VAPID config:", {
  pub_len: VAPID_PUBLIC.length,
  pub_prefix: VAPID_PUBLIC.slice(0, 6),
  priv_len: VAPID_PRIVATE.length,
  priv_prefix: VAPID_PRIVATE.slice(0, 6),
});

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(
    "mailto:soporte@torneosmastersdelgolfo.com",
    VAPID_PUBLIC,
    VAPID_PRIVATE,
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
      return new Response(JSON.stringify({ error: "VAPID keys no configuradas en el servidor" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { aviso_id } = await req.json();
    if (!aviso_id) throw new Error("aviso_id requerido");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const token = authHeader.replace("Bearer ", "");
    const { data: { user } } = await supabase.auth.getUser(token);
    if (!user) return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: canManage } = await supabase.rpc("can_manage_avisos", { _user_id: user.id });
    if (!canManage) return new Response(JSON.stringify({ error: "Sin permisos" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: aviso, error: aErr } = await supabase
      .from("avisos").select("*").eq("id", aviso_id).single();
    if (aErr || !aviso) throw new Error("Aviso no encontrado");

    const { data: subs, error: sErr } = await supabase
      .from("push_subscriptions").select("*");
    if (sErr) throw sErr;

    const payload = JSON.stringify({
      title: aviso.titulo,
      body: aviso.cuerpo.slice(0, 180),
      url: "/avisos",
      icon: "/pwa-192x192.png",
      badge: "/pwa-192x192.png",
      tag: `aviso-${aviso.id}`,
    });

    let ok = 0, fail = 0;
    const eliminadas: string[] = [];
    await Promise.all((subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({
          endpoint: s.endpoint,
          keys: { p256dh: s.p256dh, auth: s.auth },
        }, payload);
        ok++;
      } catch (e: any) {
        fail++;
        const sc = e?.statusCode;
        // 401/403 = VAPID mismatch o credenciales inválidas → suscripción inservible
        // 404/410 = endpoint expirado/desuscrito
        if (sc === 401 || sc === 403 || sc === 404 || sc === 410) {
          await supabase.from("push_subscriptions").delete().eq("id", s.id);
          eliminadas.push(s.endpoint);
        }
        console.error("push fail", s.endpoint, sc, e?.body);
      }
    }));

    await supabase.from("avisos")
      .update({ push_enviado: true, push_enviado_en: new Date().toISOString() })
      .eq("id", aviso_id);

    return new Response(JSON.stringify({ ok, fail, total: subs?.length ?? 0, eliminadas: eliminadas.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("enviar-aviso-push", e);
    return new Response(JSON.stringify({ error: e?.message ?? "error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
