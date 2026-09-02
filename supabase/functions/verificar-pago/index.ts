import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Usar service role key para no requerir autenticación de usuario
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const { sessionId, inscripcionId } = await req.json();

    if (!sessionId || !inscripcionId) {
      throw new Error("Faltan parámetros requeridos");
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Verificar el estado de la sesión de Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    // Bind the Stripe session to the inscripcion to prevent reuse of a paid
    // session against a different team's inscription.
    const sessionInscripcionId = session.metadata?.inscripcion_id;
    if (!sessionInscripcionId || sessionInscripcionId !== inscripcionId) {
      throw new Error("La sesión de pago no corresponde a esta inscripción");
    }

    if (session.payment_status !== "paid") {
      throw new Error("El pago no ha sido completado");
    }

    const paymentIntentId = typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;

    // Actualizar el estado de la inscripción
    // Sincronizar el total con lo que Stripe realmente cobró
    const totalRealCobrado = session.amount_total;

    // Idempotente: leemos el estado actual y solo actualizamos si hace falta.
    // Evitamos PostgREST .or() con valores que pueden contener caracteres especiales
    // (cs_live_*, pi_*, etc.) y que rompían el parser con errores como
    // "column inscripciones.estado_pago does not exist".
    const { data: current, error: readError } = await supabaseClient
      .from("inscripciones")
      .select("id, estado_pago, referencia")
      .eq("id", inscripcionId)
      .maybeSingle();

    if (readError) {
      console.error("Error leyendo inscripción:", readError);
      throw new Error("Error al leer la inscripción");
    }

    if (!current) {
      console.error("Inscripción no encontrada:", inscripcionId);
      throw new Error("Inscripción no encontrada");
    }

    const needsUpdate =
      current.estado_pago !== "PAGADO" ||
      (paymentIntentId && current.referencia !== paymentIntentId);

    let updRowsCount = 0;
    if (needsUpdate) {
      const { data: updRows, error: updateError } = await supabaseClient
        .from("inscripciones")
        .update({
          estado_pago: "PAGADO",
          referencia: paymentIntentId ?? current.referencia,
          total: totalRealCobrado ?? undefined,
          updated_at: new Date().toISOString(),
        })
        .eq("id", inscripcionId)
        .select("id");

      if (updateError) {
        console.error("Error actualizando inscripción:", updateError);
        throw new Error("Error al actualizar la inscripción");
      }
      updRowsCount = updRows?.length ?? 0;
    }
    console.log("verificar-pago update rows:", updRowsCount, "inscripcion:", inscripcionId);

    // Activar las pollas incluidas en la inscripción SOLO cuando Stripe confirmó el cobro
    const { error: pollasActError } = await supabaseClient
      .from("inscripcion_pollas")
      .update({ estado: "activa" })
      .eq("inscripcion_id", inscripcionId)
      .eq("estado", "pendiente_revision")
      .is("comprobante_url", null);
    if (pollasActError) {
      console.error("Error activando pollas de la inscripción:", pollasActError);
    }



    // Obtener inscripción completa para regresar datos al cliente sin depender de la sesión del navegador
    const { data: inscripcionData, error: inscripcionError } = await supabaseClient
      .from("inscripciones")
      .select(`
        *,
        equipo:equipos(*),
        torneo:torneos(*),
        inscripcion_pollas(
          *,
          polla:pollas(*)
        )
      `)
      .eq("id", inscripcionId)
      .single();

    if (inscripcionError || !inscripcionData) {
      console.error("Error obteniendo inscripción completa:", inscripcionError);
      throw new Error("Error al obtener la inscripción verificada");
    }

    // Registrar el ingreso usando upsert para evitar duplicados
    // Usar el monto real cobrado por Stripe (amount_total de la sesión) en vez del total de inscripción
    // Usar inscripcionId como referencia para que el frontend pueda mapear el nombre del equipo/participante
    if (inscripcionData.torneo_id) {
      const montoRealCobrado = session.amount_total || inscripcionData.total;
      const equipoNombre = inscripcionData.equipo?.nombre || "";
      const origenLabel = equipoNombre
        ? `Inscripción - ${equipoNombre}`
        : "Stripe";
      await supabaseClient.from("ingresos").upsert(
        {
          torneo_id: inscripcionData.torneo_id,
          tipo: "inscripcion",
          origen: origenLabel,
          monto: montoRealCobrado,
          referencia: inscripcionId,
          fecha: new Date().toISOString(),
        },
        { onConflict: "referencia,tipo" }
      );
    }

    console.log("Pago verificado exitosamente:", inscripcionId);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Pago verificado y registrado",
        inscripcionId,
        inscripcion: inscripcionData,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error en verificar-pago:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
