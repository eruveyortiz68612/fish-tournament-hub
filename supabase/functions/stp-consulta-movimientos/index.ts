import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function formatFecha(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

function buildConsultaOrdenesSOAP(
  empresa: string,
  fechaInicio: string,
  fechaFin: string,
  tipo: "enviadas" | "recibidas"
): string {
  const method = tipo === "enviadas" ? "consultaOrdenesEnviadas" : "consultaOrdenesRecibidas";
  return `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ord="http://h2h.integration.spei.enlacefi.lgec.com/">
  <soapenv:Header/>
  <soapenv:Body>
    <ord:${method}>
      <empresa>${empresa}</empresa>
      <fechaOperacionInicial>${fechaInicio}</fechaOperacionInicial>
      <fechaOperacionFinal>${fechaFin}</fechaOperacionFinal>
    </ord:${method}>
  </soapenv:Body>
</soapenv:Envelope>`;
}

interface OrdenSTP {
  claveRastreo: string;
  monto: number;
  concepto: string;
  fechaOperacion: string;
  estado: string;
  cuentaBeneficiario?: string;
  nombreBeneficiario?: string;
  cuentaOrdenante?: string;
  nombreOrdenante?: string;
  referenciaNumerica?: string;
}

function parseOrdenesFromXML(xml: string): OrdenSTP[] {
  const ordenes: OrdenSTP[] = [];
  // Match each <orden>...</orden> block
  const ordenRegex = /<orden>([\s\S]*?)<\/orden>/g;
  let match;

  while ((match = ordenRegex.exec(xml)) !== null) {
    const block = match[1];
    const get = (tag: string) => {
      const m = block.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
      return m ? m[1] : "";
    };

    ordenes.push({
      claveRastreo: get("claveRastreo"),
      monto: parseFloat(get("monto") || "0"),
      concepto: get("conceptoPago") || get("concepto") || "",
      fechaOperacion: get("fechaOperacion"),
      estado: get("estado") || "LQ",
      cuentaBeneficiario: get("cuentaBeneficiario"),
      nombreBeneficiario: get("nombreBeneficiario"),
      cuentaOrdenante: get("cuentaOrdenante"),
      nombreOrdenante: get("nombreOrdenante"),
      referenciaNumerica: get("referenciaNumerica"),
    });
  }

  return ordenes;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const stpEmpresa = Deno.env.get("STP_EMPRESA");
    const stpWsdlUrl = Deno.env.get("STP_WSDL_URL");

    if (!stpEmpresa || !stpWsdlUrl) {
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

    const { cuenta_bancaria_id, fecha_inicio, fecha_fin } = await req.json();

    if (!cuenta_bancaria_id) {
      throw new Error("cuenta_bancaria_id es requerido");
    }

    // Default to last 7 days
    const now = new Date();
    const defaultStart = new Date(now);
    defaultStart.setDate(defaultStart.getDate() - 7);

    const fechaIni = fecha_inicio || formatFecha(defaultStart);
    const fechaFn = fecha_fin || formatFecha(now);

    const adminSupabase = createClient(supabaseUrl, supabaseKey);

    // Fetch both sent and received orders
    const baseUrl = stpWsdlUrl.replace(/\/[^/]*$/, "");
    
    const [enviadasRes, recibidasRes] = await Promise.all([
      fetch(stpWsdlUrl, {
        method: "POST",
        headers: { "Content-Type": "text/xml; charset=utf-8", "SOAPAction": "" },
        body: buildConsultaOrdenesSOAP(stpEmpresa, fechaIni, fechaFn, "enviadas"),
      }),
      fetch(stpWsdlUrl, {
        method: "POST",
        headers: { "Content-Type": "text/xml; charset=utf-8", "SOAPAction": "" },
        body: buildConsultaOrdenesSOAP(stpEmpresa, fechaIni, fechaFn, "recibidas"),
      }),
    ]);

    const [enviadasXml, recibidasXml] = await Promise.all([
      enviadasRes.text(),
      recibidasRes.text(),
    ]);

    console.log("STP enviadas response length:", enviadasXml.length);
    console.log("STP recibidas response length:", recibidasXml.length);

    const enviadas = parseOrdenesFromXML(enviadasXml);
    const recibidas = parseOrdenesFromXML(recibidasXml);

    let insertedCount = 0;

    // Process sent orders (egresos - negative amounts)
    for (const orden of enviadas) {
      // Check if already exists
      const { data: existing } = await adminSupabase
        .from("movimientos_bancarios")
        .select("id")
        .eq("stp_id", orden.claveRastreo)
        .maybeSingle();

      if (!existing) {
        const fechaFormatted = orden.fechaOperacion
          ? `${orden.fechaOperacion.substring(0, 4)}-${orden.fechaOperacion.substring(4, 6)}-${orden.fechaOperacion.substring(6, 8)}`
          : new Date().toISOString().split("T")[0];

        await adminSupabase.from("movimientos_bancarios").insert({
          cuenta_bancaria_id,
          fecha: fechaFormatted,
          concepto: orden.concepto || `Transferencia a ${orden.nombreBeneficiario || ""}`,
          referencia: orden.referenciaNumerica || orden.claveRastreo,
          monto: -Math.round(orden.monto * 100), // negative for egresos
          stp_id: orden.claveRastreo,
          tipo_movimiento: "EGRESO",
        });
        insertedCount++;
      }
    }

    // Process received orders (abonos - positive amounts)
    for (const orden of recibidas) {
      const { data: existing } = await adminSupabase
        .from("movimientos_bancarios")
        .select("id")
        .eq("stp_id", orden.claveRastreo)
        .maybeSingle();

      if (!existing) {
        const fechaFormatted = orden.fechaOperacion
          ? `${orden.fechaOperacion.substring(0, 4)}-${orden.fechaOperacion.substring(4, 6)}-${orden.fechaOperacion.substring(6, 8)}`
          : new Date().toISOString().split("T")[0];

        await adminSupabase.from("movimientos_bancarios").insert({
          cuenta_bancaria_id,
          fecha: fechaFormatted,
          concepto: orden.concepto || `Depósito de ${orden.nombreOrdenante || ""}`,
          referencia: orden.referenciaNumerica || orden.claveRastreo,
          monto: Math.round(orden.monto * 100), // positive for abonos
          stp_id: orden.claveRastreo,
          tipo_movimiento: "ABONO",
        });
        insertedCount++;
      }
    }

    // Update sync timestamp
    await adminSupabase
      .from("cuentas_bancarias")
      .update({ ultima_sincronizacion: new Date().toISOString() })
      .eq("id", cuenta_bancaria_id);

    return new Response(
      JSON.stringify({
        success: true,
        enviadas: enviadas.length,
        recibidas: recibidas.length,
        nuevos_registrados: insertedCount,
        periodo: { inicio: fechaIni, fin: fechaFn },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("Error consultando movimientos STP:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
