import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // STP sends notifications as JSON or XML depending on configuration
    const contentType = req.headers.get("content-type") || "";
    let claveRastreo: string | null = null;
    let estado: string | null = null;
    let causaDevolucion: string | null = null;

    if (contentType.includes("application/json")) {
      const body = await req.json();
      claveRastreo = body.claveRastreo || body.clave_rastreo;
      estado = body.estado;
      causaDevolucion = body.causaDevolucion || body.causa_devolucion;
    } else {
      // Parse XML response from STP
      const bodyText = await req.text();
      console.log("STP Webhook raw body:", bodyText);

      const claveMatch = bodyText.match(/<claveRastreo>([^<]*)<\/claveRastreo>/);
      const estadoMatch = bodyText.match(/<estado>([^<]*)<\/estado>/);
      const causaMatch = bodyText.match(/<causaDevolucion>([^<]*)<\/causaDevolucion>/);

      claveRastreo = claveMatch ? claveMatch[1] : null;
      estado = estadoMatch ? estadoMatch[1] : null;
      causaDevolucion = causaMatch ? causaMatch[1] : null;
    }

    if (!claveRastreo) {
      console.error("No claveRastreo found in webhook payload");
      return new Response(
        JSON.stringify({ error: "claveRastreo required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Find the transfer by clave de rastreo
    const { data: transferencia, error: findError } = await supabase
      .from("transferencias_spei")
      .select("id, estado")
      .eq("stp_clave_rastreo", claveRastreo)
      .single();

    if (findError || !transferencia) {
      console.error("Transfer not found for claveRastreo:", claveRastreo);
      return new Response(
        JSON.stringify({ error: "Transfer not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Map STP status to our internal status
    let nuevoEstado: string;
    let errorMensaje: string | null = null;

    switch (estado?.toUpperCase()) {
      case "LQ": // Liquidada
      case "LIQUIDADA":
      case "CCE": // Confirmación de envío exitoso
        nuevoEstado = "COMPLETADO";
        break;
      case "DV": // Devuelta
      case "DEVUELTA":
        nuevoEstado = "DEVUELTO";
        errorMensaje = causaDevolucion || "Transferencia devuelta por el banco receptor";
        break;
      case "CXL": // Cancelada
      case "CANCELADA":
        nuevoEstado = "ERROR";
        errorMensaje = causaDevolucion || "Transferencia cancelada";
        break;
      default:
        console.log(`Unknown STP status: ${estado} for claveRastreo: ${claveRastreo}`);
        nuevoEstado = "PROCESANDO";
    }

    // Update the transfer
    const updateData: Record<string, unknown> = { estado: nuevoEstado };
    if (errorMensaje) updateData.error_mensaje = errorMensaje;
    if (nuevoEstado === "COMPLETADO") updateData.executed_at = new Date().toISOString();

    await supabase
      .from("transferencias_spei")
      .update(updateData)
      .eq("id", transferencia.id);

    console.log(`Transfer ${transferencia.id} updated to ${nuevoEstado}`);

    return new Response(
      JSON.stringify({ success: true, estado: nuevoEstado }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("STP Webhook error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
