import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Método no permitido" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const authHeader = req.headers.get("Authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return json(401, { error: "Tu sesión expiró. Vuelve a iniciar sesión." });
  }

  const authClient = createClient(supabaseUrl, anonKey);
  const admin = createClient(supabaseUrl, serviceRoleKey);
  const token = authHeader.slice("Bearer ".length);
  const { data: userData, error: userError } = await authClient.auth.getUser(token);
  const user = userData.user;

  if (userError || !user) {
    return json(401, { error: "Tu sesión expiró. Vuelve a iniciar sesión." });
  }

  let rutas: string[] = [];

  try {
    const body = await req.json();
    const inscripcionId = typeof body.inscripcionId === "string" ? body.inscripcionId : "";
    rutas = Array.isArray(body.rutas)
      ? Array.from(new Set(body.rutas.filter((ruta: unknown): ruta is string => typeof ruta === "string" && ruta.length > 0)))
      : [];

    if (!inscripcionId || rutas.length === 0 || rutas.length > 5) {
      return json(400, { error: "Los comprobantes enviados no son válidos." });
    }

    if (rutas.some((ruta) => !ruta.startsWith(`${user.id}-`))) {
      return json(403, { error: "No tienes permiso para usar estos comprobantes." });
    }

    const { data: inscripcion, error: inscripcionError } = await admin
      .from("inscripciones")
      .select("id, equipo_id, estado_pago, metodo_pago, total, participantes:participantes!inner(user_id)")
      .eq("id", inscripcionId)
      .eq("participantes.user_id", user.id)
      .maybeSingle();

    if (inscripcionError) throw inscripcionError;
    if (!inscripcion) {
      return json(403, { error: "No tienes permiso para modificar esta inscripción." });
    }
    if (inscripcion.estado_pago !== "PENDIENTE_PAGO" || inscripcion.metodo_pago !== "stripe") {
      return json(409, { error: "Esta inscripción ya no puede cambiarse a transferencia." });
    }

    const nuevoTotal = Math.max(0, Math.round(inscripcion.total * 0.95824 - 348));
    const { error: updateError } = await admin
      .from("inscripciones")
      .update({
        metodo_pago: "transferencia",
        estado_pago: "EN_REVISION",
        total: nuevoTotal,
        ficha_url: rutas.join(","),
      })
      .eq("id", inscripcionId)
      .eq("estado_pago", "PENDIENTE_PAGO")
      .eq("metodo_pago", "stripe");

    if (updateError) throw updateError;
    return json(200, { ok: true, total: nuevoTotal });
  } catch (error) {
    console.error("Error cambiando inscripción a transferencia:", error);
    if (rutas.length > 0) {
      const { error: cleanupError } = await admin.storage.from("comprobantes").remove(rutas);
      if (cleanupError) console.error("No se pudieron limpiar comprobantes:", cleanupError);
    }
    return json(500, { error: "No se pudo actualizar el pago. Intenta de nuevo." });
  }
});