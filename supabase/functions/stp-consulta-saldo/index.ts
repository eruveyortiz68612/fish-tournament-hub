import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function buildConsultaSaldoSOAP(empresa: string, cuenta: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ord="http://h2h.integration.spei.enlacefi.lgec.com/">
  <soapenv:Header/>
  <soapenv:Body>
    <ord:consultaSaldo>
      <empresa>${empresa}</empresa>
      <cuenta>${cuenta}</cuenta>
    </ord:consultaSaldo>
  </soapenv:Body>
</soapenv:Envelope>`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const stpEmpresa = Deno.env.get("STP_EMPRESA");
    const stpCuentaOrdenante = Deno.env.get("STP_CUENTA_ORDENANTE");
    const stpWsdlUrl = Deno.env.get("STP_WSDL_URL");

    if (!stpEmpresa || !stpCuentaOrdenante || !stpWsdlUrl) {
      throw new Error("Credenciales de STP no configuradas.");
    }

    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Require FINANZAS or ADMIN role
    const adminCheck = createClient(supabaseUrl, supabaseKey);
    const { data: roles } = await adminCheck.from('user_roles').select('role').eq('user_id', claimsData.claims.sub as string);
    if (!roles?.some((r: { role: string }) => r.role === 'ADMIN' || r.role === 'FINANZAS')) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { cuenta_bancaria_id } = await req.json();

    // Call STP SOAP API
    const soapXml = buildConsultaSaldoSOAP(stpEmpresa, stpCuentaOrdenante);

    const stpResponse = await fetch(stpWsdlUrl.replace("registraOrden", "consultaSaldo"), {
      method: "POST",
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        "SOAPAction": "",
      },
      body: soapXml,
    });

    const responseText = await stpResponse.text();
    console.log("STP consultaSaldo response:", responseText);

    // Parse saldo from XML response
    const saldoMatch = responseText.match(/<saldo>([^<]*)<\/saldo>/);
    const saldo = saldoMatch ? parseFloat(saldoMatch[1]) : null;

    if (saldo !== null && cuenta_bancaria_id) {
      // Update saldo in cuentas_bancarias (convert to centavos)
      const adminSupabase = createClient(supabaseUrl, supabaseKey);
      await adminSupabase
        .from("cuentas_bancarias")
        .update({
          saldo_actual: Math.round(saldo * 100),
          ultima_sincronizacion: new Date().toISOString(),
        })
        .eq("id", cuenta_bancaria_id);
    }

    return new Response(
      JSON.stringify({
        success: true,
        saldo: saldo !== null ? Math.round(saldo * 100) : null,
        saldo_formatted: saldo !== null ? saldo.toFixed(2) : "No disponible",
        timestamp: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("Error consultando saldo STP:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
