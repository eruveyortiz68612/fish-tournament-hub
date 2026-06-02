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

  // Authenticate webhook via shared secret. STP must be configured to send
  // this header. Without it, any actor could inject fake bank notifications.
  const expectedSecret = Deno.env.get("STP_WEBHOOK_SECRET");
  const providedSecret =
    req.headers.get("x-stp-webhook-secret") ??
    req.headers.get("x-webhook-secret");
  if (!expectedSecret || providedSecret !== expectedSecret) {
    console.warn("STP webhook unauthorized: missing or invalid secret");
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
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
    let tipoNotificacion: string | null = null; // "envio" or "abono"
    let monto: number | null = null;
    let cuentaBeneficiario: string | null = null;
    let cuentaOrdenante: string | null = null;
    let nombreOrdenante: string | null = null;
    let conceptoPago: string | null = null;
    let referenciaNumerica: string | null = null;
    let fechaOperacion: string | null = null;

    if (contentType.includes("application/json")) {
      const body = await req.json();
      claveRastreo = body.claveRastreo || body.clave_rastreo;
      estado = body.estado;
      causaDevolucion = body.causaDevolucion || body.causa_devolucion;
      tipoNotificacion = body.tipo || body.tipoNotificacion;
      monto = body.monto ? parseFloat(body.monto) : null;
      cuentaBeneficiario = body.cuentaBeneficiario || body.cuenta_beneficiario;
      cuentaOrdenante = body.cuentaOrdenante || body.cuenta_ordenante;
      nombreOrdenante = body.nombreOrdenante || body.nombre_ordenante;
      conceptoPago = body.conceptoPago || body.concepto_pago || body.concepto;
      referenciaNumerica = body.referenciaNumerica || body.referencia_numerica;
      fechaOperacion = body.fechaOperacion || body.fecha_operacion;
    } else {
      // Parse XML response from STP
      const bodyText = await req.text();
      console.log("STP Webhook raw body:", bodyText);

      const get = (tag: string) => {
        const m = bodyText.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
        return m ? m[1] : null;
      };

      claveRastreo = get("claveRastreo");
      estado = get("estado");
      causaDevolucion = get("causaDevolucion");
      tipoNotificacion = get("tipo") || get("tipoNotificacion");
      const montoStr = get("monto");
      monto = montoStr ? parseFloat(montoStr) : null;
      cuentaBeneficiario = get("cuentaBeneficiario");
      cuentaOrdenante = get("cuentaOrdenante");
      nombreOrdenante = get("nombreOrdenante");
      conceptoPago = get("conceptoPago") || get("concepto");
      referenciaNumerica = get("referenciaNumerica");
      fechaOperacion = get("fechaOperacion");
    }

    if (!claveRastreo) {
      console.error("No claveRastreo found in webhook payload");
      return new Response(
        JSON.stringify({ error: "claveRastreo required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`STP Webhook: claveRastreo=${claveRastreo}, estado=${estado}, tipo=${tipoNotificacion}, monto=${monto}`);

    // --- Handle outgoing transfer notifications (existing logic) ---
    const { data: transferencia } = await supabase
      .from("transferencias_spei")
      .select("id, estado")
      .eq("stp_clave_rastreo", claveRastreo)
      .maybeSingle();

    if (transferencia) {
      // This is a notification for an outgoing transfer we initiated
      let nuevoEstado: string;
      let errorMensaje: string | null = null;

      switch (estado?.toUpperCase()) {
        case "LQ":
        case "LIQUIDADA":
        case "CCE":
          nuevoEstado = "COMPLETADO";
          break;
        case "DV":
        case "DEVUELTA":
          nuevoEstado = "DEVUELTO";
          errorMensaje = causaDevolucion || "Transferencia devuelta por el banco receptor";
          break;
        case "CXL":
        case "CANCELADA":
          nuevoEstado = "ERROR";
          errorMensaje = causaDevolucion || "Transferencia cancelada";
          break;
        default:
          nuevoEstado = "PROCESANDO";
      }

      const updateData: Record<string, unknown> = { estado: nuevoEstado };
      if (errorMensaje) updateData.error_mensaje = errorMensaje;
      if (nuevoEstado === "COMPLETADO") updateData.executed_at = new Date().toISOString();

      await supabase
        .from("transferencias_spei")
        .update(updateData)
        .eq("id", transferencia.id);

      console.log(`Transfer ${transferencia.id} updated to ${nuevoEstado}`);

      return new Response(
        JSON.stringify({ success: true, tipo: "envio", estado: nuevoEstado }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // --- Handle incoming deposit (abono) notifications ---
    if (monto && monto > 0) {
      console.log(`Incoming deposit detected: ${monto} from ${nombreOrdenante || "unknown"}`);

      // Check if already registered
      const { data: existing } = await supabase
        .from("movimientos_bancarios")
        .select("id")
        .eq("stp_id", claveRastreo)
        .maybeSingle();

      if (!existing) {
        // Find the STP account by matching our CLABE
        const stpCuenta = Deno.env.get("STP_CUENTA_ORDENANTE");
        let cuentaBancariaId: string | null = null;

        if (stpCuenta) {
          const { data: cuenta } = await supabase
            .from("cuentas_bancarias")
            .select("id")
            .eq("clabe", stpCuenta)
            .eq("activa", true)
            .maybeSingle();

          cuentaBancariaId = cuenta?.id || null;
        }

        // If no matching account, try to find the first active STP account
        if (!cuentaBancariaId) {
          const { data: cuentas } = await supabase
            .from("cuentas_bancarias")
            .select("id")
            .eq("activa", true)
            .limit(1);

          cuentaBancariaId = cuentas?.[0]?.id || null;
        }

        if (cuentaBancariaId) {
          const fechaFormatted = fechaOperacion
            ? `${fechaOperacion.substring(0, 4)}-${fechaOperacion.substring(4, 6)}-${fechaOperacion.substring(6, 8)}`
            : new Date().toISOString().split("T")[0];

          await supabase.from("movimientos_bancarios").insert({
            cuenta_bancaria_id: cuentaBancariaId,
            fecha: fechaFormatted,
            concepto: conceptoPago || `Depósito de ${nombreOrdenante || "Desconocido"}`,
            referencia: referenciaNumerica || claveRastreo,
            monto: Math.round(monto * 100), // positive = income, in centavos
            stp_id: claveRastreo,
            tipo_movimiento: "ABONO",
          });

          console.log(`Incoming deposit registered: ${monto} MXN, claveRastreo: ${claveRastreo}`);
        } else {
          console.warn("No active bank account found to register incoming deposit");
        }
      }

      return new Response(
        JSON.stringify({ success: true, tipo: "abono", monto }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Unknown notification type
    console.log(`Unknown webhook notification for claveRastreo: ${claveRastreo}`);
    return new Response(
      JSON.stringify({ success: true, tipo: "unknown" }),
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
