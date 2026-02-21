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
     const belvoSecretId = Deno.env.get("BELVO_SECRET_ID");
     const belvoSecretPassword = Deno.env.get("BELVO_SECRET_PASSWORD");
 
     if (!belvoSecretId || !belvoSecretPassword) {
       throw new Error("Belvo credentials not configured");
     }
 
     const supabase = createClient(supabaseUrl, supabaseKey);
     const { transferencia_id } = await req.json();
 
     if (!transferencia_id) {
       throw new Error("transferencia_id is required");
     }
 
     // Get transfer details
     const { data: transferencia, error: transError } = await supabase
       .from("transferencias_spei")
       .select("*, cuentas_bancarias!inner(*)")
       .eq("id", transferencia_id)
       .single();
 
     if (transError || !transferencia) {
       throw new Error("Transferencia not found");
     }
 
     if (transferencia.estado !== "PENDIENTE") {
       throw new Error("Esta transferencia ya fue procesada");
     }
 
     const cuenta = transferencia.cuentas_bancarias;
     if (!cuenta.belvo_link_id) {
       throw new Error("La cuenta origen no tiene conexión con Belvo");
     }
 
     // Create Belvo auth header
     const belvoAuth = btoa(`${belvoSecretId}:${belvoSecretPassword}`);
     const belvoBaseUrl = "https://sandbox.belvo.com"; // Use "https://api.belvo.com" for production
 
     // Create payment intent with Belvo
     const paymentResponse = await fetch(`${belvoBaseUrl}/payments/`, {
       method: "POST",
       headers: {
         "Authorization": `Basic ${belvoAuth}`,
         "Content-Type": "application/json",
       },
       body: JSON.stringify({
         payment_intent: {
           amount: (transferencia.monto / 100).toFixed(2),
           currency: "MXN",
           description: transferencia.concepto,
           beneficiary: {
             bank_account: {
               type: "CLABE",
               number: transferencia.beneficiario_clabe,
               holder_name: transferencia.beneficiario_nombre,
             },
           },
         },
         link: cuenta.belvo_link_id,
       }),
     });
 
     if (!paymentResponse.ok) {
       const errorData = await paymentResponse.text();
       console.error("Belvo payment error:", errorData);
       
       // Update transfer with error
       await supabase
         .from("transferencias_spei")
         .update({
           estado: "ERROR",
           error_mensaje: "Error al procesar con Belvo: " + errorData,
         })
         .eq("id", transferencia_id);
 
       throw new Error("Error al crear pago en Belvo");
     }
 
     const paymentResult = await paymentResponse.json();
 
     // Update transfer with Belvo payment ID
     await supabase
       .from("transferencias_spei")
       .update({
         estado: "PROCESANDO",
         belvo_payment_id: paymentResult.id,
       })
       .eq("id", transferencia_id);
 
     return new Response(
       JSON.stringify({
         success: true,
         message: "Transferencia enviada a procesar",
         belvo_payment_id: paymentResult.id,
       }),
       { headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
  } catch (error: unknown) {
    console.error("Error creating transfer:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
       { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
   }
 });