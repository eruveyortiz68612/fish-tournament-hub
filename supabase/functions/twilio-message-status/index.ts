import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { getAuthContext } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface StatusRequest {
  messageSid: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const auth = await getAuthContext(req, ["ADMIN", "OPERACIONES", "JUEZ", "MARKETING"]);
    if (!auth.userId || !auth.isStaff) {
      return new Response(JSON.stringify({ error: "No autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messageSid }: StatusRequest = await req.json();

    if (!messageSid || typeof messageSid !== "string" || !/^[A-Za-z0-9]{10,64}$/.test(messageSid)) {
      return new Response(JSON.stringify({ error: "messageSid inválido" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
    const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");

    if (!accountSid || !authToken) {
      throw new Error("Credenciales de Twilio no configuradas");
    }

    const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages/${messageSid}.json`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: "Basic " + btoa(`${accountSid}:${authToken}`),
      },
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("Error consultando status Twilio:", result);
      return new Response(JSON.stringify({ error: result.message || "Error consultando Twilio" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        messageSid: result.sid,
        status: result.status,
        to: result.to,
        from: result.from,
        errorCode: result.error_code,
        errorMessage: result.error_message,
        dateCreated: result.date_created,
        dateUpdated: result.date_updated,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("Error en twilio-message-status:", error);
    const message = error instanceof Error ? error.message : "Error desconocido";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
