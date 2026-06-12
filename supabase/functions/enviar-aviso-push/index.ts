// Envía notificaciones Web Push (VAPID) a todos los suscriptores que aplican
// para un aviso publicado. Marca el aviso como push_enviado=true.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import webpush from "https://esm.sh/web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY")!;

webpush.setVapidDetails(
  "mailto:soporte@torneosmastersdelgolfo.com",
  VAPID_PUBLIC,
  VAPID_PRIVATE,
);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { aviso_id } = await req.json();
    if (!aviso_id) throw new Error("aviso_id requerido");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Validar caller (admin/marketing)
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

    // Audiencia: por ahora enviamos a todos los suscriptores (segmentación se aplica en feed RLS).
    // Mejora futura: filtrar por modalidad/equipo/rol.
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
    await Promise.all((subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({
          endpoint: s.endpoint,
          keys: { p256dh: s.p256dh, auth: s.auth },
        }, payload);
        ok++;
      } catch (e: any) {
        fail++;
        // Limpia suscripciones inválidas
        if (e?.statusCode === 404 || e?.statusCode === 410) {
          await supabase.from("push_subscriptions").delete().eq("id", s.id);
        }
        console.error("push fail", s.endpoint, e?.statusCode, e?.body);
      }
    }));

    await supabase.from("avisos")
      .update({ push_enviado: true, push_enviado_en: new Date().toISOString() })
      .eq("id", aviso_id);

    return new Response(JSON.stringify({ ok, fail, total: subs?.length ?? 0 }), {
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
