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

  const removeUploadedFiles = async () => {
    if (rutas.length === 0) return;
    const { error } = await admin.storage.from("comprobantes").remove(rutas);
    if (error) console.error("No se pudieron limpiar comprobantes:", error);
  };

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
      await removeUploadedFiles();
      return json(403, { error: "No tienes permiso para usar estos comprobantes." });
    }

    const { data: inscripcion, error: inscripcionError } = await admin
      .from("inscripciones")
      .select("id, equipo_id, estado_pago, metodo_pago, total")
      .eq("id", inscripcionId)
      .maybeSingle();

    if (inscripcionError) throw inscripcionError;
    if (!inscripcion) {
      await removeUploadedFiles();
      return json(404, { error: "Inscripción no encontrada." });
    }

    const { data: participante, error: participanteError } = await admin
      .from("participantes")
      .select("id")
      .eq("equipo_id", inscripcion.equipo_id)
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (participanteError) throw participanteError;
    if (!participante) {
      await removeUploadedFiles();
      return json(403, { error: "No tienes permiso para modificar esta inscripción." });
    }
    if (inscripcion.estado_pago !== "PENDIENTE_PAGO" || inscripcion.metodo_pago !== "stripe") {
      await removeUploadedFiles();
      return json(409, { error: "Esta inscripción ya no puede cambiarse a transferencia." });
    }

    const nuevoTotal = Math.max(0, Math.round(inscripcion.total * 0.95824 - 348));
    const { data: updated, error: updateError } = await admin
      .from("inscripciones")
      .update({
        metodo_pago: "transferencia",
        estado_pago: "EN_REVISION",
        total: nuevoTotal,
        ficha_url: rutas.join(","),
      })
      .eq("id", inscripcionId)
      .eq("estado_pago", "PENDIENTE_PAGO")
      .eq("metodo_pago", "stripe")
      .select("id")
      .maybeSingle();

    if (updateError) throw updateError;
    if (!updated) {
      await removeUploadedFiles();
      return json(409, { error: "El estado de la inscripción cambió. Actualiza la página." });
    }
    return json(200, { ok: true, total: nuevoTotal });
  } catch (error) {
    console.error("Error cambiando inscripción a transferencia:", error);
    await removeUploadedFiles();
    return json(500, { error: "No se pudo actualizar el pago. Intenta de nuevo." });
  }
});