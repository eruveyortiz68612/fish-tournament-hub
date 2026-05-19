import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Generate a unique clave de rastreo
function generateClaveRastreo(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `FTH${timestamp}${random}`.toUpperCase().substring(0, 30);
}

// Build the cadena original for STP signing
function buildCadenaOriginal(orden: Record<string, string | number>): string {
  // STP cadena original format: ||field1|field2|field3|...|
  const fields = [
    orden.institucionContraparte,
    orden.empresa,
    orden.fechaOperacion,
    orden.claveRastreo,
    orden.institucionOperante,
    orden.monto,
    orden.tipoPago,
    orden.tipoCuentaOrdenante,
    orden.tipoCuentaBeneficiario,
    orden.cuentaOrdenante,
    orden.cuentaBeneficiario,
    orden.nombreBeneficiario,
    orden.nombreOrdenante,
    orden.rfcCurpBeneficiario,
    orden.rfcCurpOrdenante,
    orden.conceptoPago,
    orden.referenciaNumerica,
  ];
  return `||${fields.join("|")}||`;
}

// Sign the cadena original with ECDSA private key
async function signCadena(cadenaOriginal: string, privateKeyPem: string): Promise<string> {
  // Decode the PEM key
  const pemContents = privateKeyPem
    .replace(/-----BEGIN (EC |RSA )?PRIVATE KEY-----/g, "")
    .replace(/-----END (EC |RSA )?PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binaryKey = Uint8Array.from(atob(pemContents), (c) => c.charCodeAt(0));

  // Import the private key
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    binaryKey,
    {
      name: "ECDSA",
      namedCurve: "P-256",
    },
    false,
    ["sign"]
  );

  // Sign the cadena
  const encoder = new TextEncoder();
  const data = encoder.encode(cadenaOriginal);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    cryptoKey,
    data
  );

  // Return base64 encoded signature
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

// Get bank code (institución contraparte) from CLABE
function getInstitucionFromCLABE(clabe: string): string {
  // First 3 digits of CLABE identify the bank
  return clabe.substring(0, 3);
}

// Build SOAP XML envelope for registraOrden
function buildSOAPEnvelope(orden: Record<string, string | number>, firma: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ord="http://h2h.integration.spei.enlacefi.lgec.com/">
  <soapenv:Header/>
  <soapenv:Body>
    <ord:registraOrden>
      <ordenPago>
        <institucionContraparte>${orden.institucionContraparte}</institucionContraparte>
        <empresa>${orden.empresa}</empresa>
        <fechaOperacion>${orden.fechaOperacion}</fechaOperacion>
        <claveRastreo>${orden.claveRastreo}</claveRastreo>
        <institucionOperante>${orden.institucionOperante}</institucionOperante>
        <monto>${orden.monto}</monto>
        <tipoPago>${orden.tipoPago}</tipoPago>
        <tipoCuentaOrdenante>${orden.tipoCuentaOrdenante}</tipoCuentaOrdenante>
        <tipoCuentaBeneficiario>${orden.tipoCuentaBeneficiario}</tipoCuentaBeneficiario>
        <cuentaOrdenante>${orden.cuentaOrdenante}</cuentaOrdenante>
        <cuentaBeneficiario>${orden.cuentaBeneficiario}</cuentaBeneficiario>
        <nombreBeneficiario>${orden.nombreBeneficiario}</nombreBeneficiario>
        <nombreOrdenante>${orden.nombreOrdenante}</nombreOrdenante>
        <rfcCurpBeneficiario>${orden.rfcCurpBeneficiario || "ND"}</rfcCurpBeneficiario>
        <rfcCurpOrdenante>${orden.rfcCurpOrdenante || "ND"}</rfcCurpOrdenante>
        <conceptoPago>${orden.conceptoPago}</conceptoPago>
        <referenciaNumerica>${orden.referenciaNumerica}</referenciaNumerica>
        <firma>${firma}</firma>
      </ordenPago>
    </ord:registraOrden>
  </soapenv:Body>
</soapenv:Envelope>`;
}

// Format date as YYYYMMDD for STP
function formatFechaOperacion(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const stpEmpresa = Deno.env.get("STP_EMPRESA");
    const stpCuentaOrdenante = Deno.env.get("STP_CUENTA_ORDENANTE");
    const stpPrivateKey = Deno.env.get("STP_PRIVATE_KEY");
    const stpWsdlUrl = Deno.env.get("STP_WSDL_URL");

    if (!stpEmpresa || !stpCuentaOrdenante || !stpPrivateKey || !stpWsdlUrl) {
      throw new Error("Credenciales de STP no configuradas. Configura STP_EMPRESA, STP_CUENTA_ORDENANTE, STP_PRIVATE_KEY y STP_WSDL_URL.");
    }

    // --- AuthN / AuthZ: require ADMIN or FINANZAS role ---
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "No autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(
        JSON.stringify({ error: "No autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: roles, error: rolesErr } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userData.user.id);
    if (rolesErr) {
      return new Response(
        JSON.stringify({ error: "Error verificando permisos" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const allowed = (roles ?? []).some((r: { role: string }) => r.role === "ADMIN" || r.role === "FINANZAS");
    if (!allowed) {
      return new Response(
        JSON.stringify({ error: "Permisos insuficientes" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { transferencia_id } = await req.json();

    if (!transferencia_id) {
      throw new Error("transferencia_id is required");
    }

    // Get transfer details
    const { data: transferencia, error: transError } = await supabase
      .from("transferencias_spei")
      .select("*")
      .eq("id", transferencia_id)
      .single();

    if (transError || !transferencia) {
      throw new Error("Transferencia no encontrada");
    }

    if (transferencia.estado !== "PENDIENTE") {
      throw new Error("Esta transferencia ya fue procesada");
    }

    // Decode private key from base64
    const privateKeyPem = atob(stpPrivateKey);

    const claveRastreo = generateClaveRastreo();
    const institucionContraparte = getInstitucionFromCLABE(transferencia.beneficiario_clabe);
    // STP institution code (STP = 646)
    const institucionOperante = "90646";

    const orden: Record<string, string | number> = {
      institucionContraparte,
      empresa: stpEmpresa,
      fechaOperacion: formatFechaOperacion(),
      claveRastreo,
      institucionOperante,
      monto: (transferencia.monto / 100).toFixed(2),
      tipoPago: "1",
      tipoCuentaOrdenante: "40",
      tipoCuentaBeneficiario: "40",
      cuentaOrdenante: stpCuentaOrdenante,
      cuentaBeneficiario: transferencia.beneficiario_clabe,
      nombreBeneficiario: transferencia.beneficiario_nombre,
      nombreOrdenante: stpEmpresa,
      rfcCurpBeneficiario: "ND",
      rfcCurpOrdenante: "ND",
      conceptoPago: transferencia.concepto,
      referenciaNumerica: transferencia.referencia_numerica || "0",
    };

    // Build cadena original and sign it
    const cadenaOriginal = buildCadenaOriginal(orden);
    console.log("Cadena original:", cadenaOriginal);

    const firma = await signCadena(cadenaOriginal, privateKeyPem);

    // Build SOAP envelope
    const soapXml = buildSOAPEnvelope(orden, firma);

    // Send to STP
    const stpResponse = await fetch(stpWsdlUrl, {
      method: "POST",
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        "SOAPAction": "",
      },
      body: soapXml,
    });

    const responseText = await stpResponse.text();
    console.log("STP Response:", responseText);

    // Parse STP response - look for resultado in XML
    const resultadoMatch = responseText.match(/<resultado>(\d+)<\/resultado>/);
    const descripcionMatch = responseText.match(/<descripcionError>([^<]*)<\/descripcionError>/);

    const resultado = resultadoMatch ? parseInt(resultadoMatch[1]) : -1;
    const descripcionError = descripcionMatch ? descripcionMatch[1] : "";

    if (resultado === 0 || stpResponse.ok && resultado > 0) {
      // Success - STP returns a positive id as resultado
      await supabase
        .from("transferencias_spei")
        .update({
          estado: "PROCESANDO",
          stp_clave_rastreo: claveRastreo,
        })
        .eq("id", transferencia_id);

      return new Response(
        JSON.stringify({
          success: true,
          message: "Transferencia SPEI enviada a STP",
          clave_rastreo: claveRastreo,
          stp_id: resultado,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } else {
      // Error from STP
      const errorMsg = descripcionError || `Error STP (código: ${resultado})`;
      
      await supabase
        .from("transferencias_spei")
        .update({
          estado: "ERROR",
          error_mensaje: errorMsg,
          stp_clave_rastreo: claveRastreo,
        })
        .eq("id", transferencia_id);

      throw new Error(errorMsg);
    }
  } catch (error: unknown) {
    console.error("Error creating STP transfer:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
