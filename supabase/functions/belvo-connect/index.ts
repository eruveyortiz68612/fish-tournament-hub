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
     const { cuenta_bancaria_id, institution, username, password } = await req.json();
 
     if (!cuenta_bancaria_id || !institution || !username || !password) {
       throw new Error("cuenta_bancaria_id, institution, username, and password are required");
     }
 
     // Create Belvo auth header
     const belvoAuth = btoa(`${belvoSecretId}:${belvoSecretPassword}`);
     const belvoBaseUrl = "https://sandbox.belvo.com"; // Use "https://api.belvo.com" for production
 
     // Register link with Belvo
     const linkResponse = await fetch(`${belvoBaseUrl}/api/links/`, {
       method: "POST",
       headers: {
         "Authorization": `Basic ${belvoAuth}`,
         "Content-Type": "application/json",
       },
       body: JSON.stringify({
         institution: institution,
         username: username,
         password: password,
         access_mode: "recurrent",
       }),
     });
 
     if (!linkResponse.ok) {
       const errorData = await linkResponse.text();
       console.error("Belvo link error:", errorData);
       throw new Error("Error al conectar con el banco. Verifica tus credenciales.");
     }
 
     const linkResult = await linkResponse.json();
 
     // Update cuenta with belvo_link_id
     const { error: updateError } = await supabase
       .from("cuentas_bancarias")
       .update({
         belvo_link_id: linkResult.id,
         ultima_sincronizacion: new Date().toISOString(),
       })
       .eq("id", cuenta_bancaria_id);
 
     if (updateError) {
       throw updateError;
     }
 
     return new Response(
       JSON.stringify({
         success: true,
         message: "Cuenta conectada exitosamente con el banco",
         link_id: linkResult.id,
       }),
       { headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
  } catch (error: unknown) {
    console.error("Error connecting account:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
       { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
   }
 });