// Crea una notificación in-app para todos los integrantes de un equipo y les
// envía la notificación push (VAPID) si tienen suscripción activa.
// Solo staff (JUEZ / OPERACIONES / ADMIN) puede invocarla.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import webpush from "https://esm.sh/web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(
    "mailto:soporte@torneosmastersdelgolfo.com",
    VAPID_PUBLIC,
    VAPID_PRIVATE,
  );
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const equipoId = typeof body?.equipo_id === "string" ? body.equipo_id : "";
    const titulo = typeof body?.titulo === "string" ? body.titulo.slice(0, 120) : "";
    const mensaje = typeof body?.mensaje === "string" ? body.mensaje.slice(0, 500) : "";
    const tipo = typeof body?.tipo === "string" ? body.tipo.slice(0, 50) : "jueceo";
    const url = typeof body?.url === "string" ? body.url.slice(0, 200) : "/leaderboard";

    if (!equipoId || !titulo || !mensaje) {
      return json({ error: "equipo_id, titulo y mensaje son requeridos" }, 400);
    }

    const svc = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "No autorizado" }, 401);
    const { data: { user } } = await svc.auth.getUser(authHeader.replace("Bearer ", ""));
    if (!user) return json({ error: "No autorizado" }, 401);

    const { data: roleRows } = await svc.from("user_roles").select("role").eq("user_id", user.id);
    const roles = (roleRows ?? []).map((r: { role: string }) => r.role);
    if (!roles.some((r) => r === "JUEZ" || r === "OPERACIONES" || r === "ADMIN")) {
      return json({ error: "Sin permisos" }, 403);
    }

    const { error: notifError } = await svc.from("notificaciones").insert({
      equipo_id: equipoId,
      tipo,
      titulo,
      mensaje,
    });
    if (notifError) throw notifError;

    // Push a los integrantes del equipo con suscripción activa
    const { data: integrantes } = await svc
      .from("participantes")
      .select("user_id")
      .eq("equipo_id", equipoId)
      .not("user_id", "is", null);
    const userIds = Array.from(
      new Set((integrantes ?? []).map((p: { user_id: string | null }) => p.user_id).filter(Boolean)),
    ) as string[];

    let pushOk = 0;
    let pushFail = 0;

    if (userIds.length > 0 && VAPID_PUBLIC && VAPID_PRIVATE) {
      const { data: subs } = await svc
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .in("user_id", userIds);

      const payload = JSON.stringify({
        title: titulo,
        body: mensaje.slice(0, 180),
        url,
        icon: "/pwa-192x192.png",
        badge: "/pwa-192x192.png",
        tag: `jueceo-${equipoId}-${Date.now()}`,
      });

      await Promise.all((subs ?? []).map(async (s: any) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
          );
          pushOk++;
        } catch (e: any) {
          pushFail++;
          const sc = e?.statusCode;
          if (sc === 401 || sc === 403 || sc === 404 || sc === 410) {
            await svc.from("push_subscriptions").delete().eq("id", s.id);
          }
        }
      }));
    }

    return json({ ok: true, pushOk, pushFail, destinatarios: userIds.length });
  } catch (e: any) {
    console.error("notificar-equipo", e);
    return json({ error: e?.message ?? "error" }, 500);
  }
});
