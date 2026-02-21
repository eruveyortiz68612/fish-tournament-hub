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
     const payload = await req.json();
 
     console.log("Belvo webhook received:", JSON.stringify(payload));
 
     const { event_type, data } = payload;
 
     switch (event_type) {
       case "PAYMENT_STATUS_UPDATED": {
         // Update transfer status based on payment status
         const { payment_id, status } = data;
 
         let estadoTransferencia = "PROCESANDO";
         if (status === "COMPLETED" || status === "PROCESSED") {
           estadoTransferencia = "EJECUTADO";
         } else if (status === "FAILED" || status === "REJECTED") {
           estadoTransferencia = "ERROR";
         }
 
         const { error } = await supabase
           .from("transferencias_spei")
           .update({
             estado: estadoTransferencia,
             executed_at: estadoTransferencia === "EJECUTADO" ? new Date().toISOString() : null,
             error_mensaje: status === "FAILED" ? data.failure_message : null,
           })
           .eq("belvo_payment_id", payment_id);
 
         if (error) {
           console.error("Error updating transfer:", error);
         }
         break;
       }
 
       case "TRANSACTIONS_CREATED": {
         // New transactions available - could trigger auto-sync
         console.log("New transactions available for link:", data.link_id);
         break;
       }
 
       case "LINK_STATUS_UPDATED": {
         // Handle link status changes (e.g., token expired)
         const { link_id, status } = data;
         if (status === "invalid") {
           // Mark cuenta as needing reconnection
           await supabase
             .from("cuentas_bancarias")
             .update({ activa: false })
             .eq("belvo_link_id", link_id);
         }
         break;
       }
 
       default:
         console.log("Unhandled webhook event:", event_type);
     }
 
     return new Response(
       JSON.stringify({ received: true }),
       { headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
  } catch (error: unknown) {
    console.error("Webhook error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
       { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
   }
 });