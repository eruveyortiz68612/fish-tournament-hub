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
     const { cuenta_bancaria_id } = await req.json();
 
     if (!cuenta_bancaria_id) {
       throw new Error("cuenta_bancaria_id is required");
     }
 
     // Get the cuenta and its belvo_link_id
     const { data: cuenta, error: cuentaError } = await supabase
       .from("cuentas_bancarias")
       .select("*")
       .eq("id", cuenta_bancaria_id)
       .single();
 
     if (cuentaError || !cuenta) {
       throw new Error("Cuenta bancaria not found");
     }
 
     if (!cuenta.belvo_link_id) {
       throw new Error("Esta cuenta no tiene conexión con Belvo. Conecta la cuenta primero.");
     }
 
     // Create Belvo auth header
     const belvoAuth = btoa(`${belvoSecretId}:${belvoSecretPassword}`);
     const belvoBaseUrl = "https://sandbox.belvo.com"; // Use "https://api.belvo.com" for production
 
     // Get transactions from last 30 days
     const dateFrom = new Date();
     dateFrom.setDate(dateFrom.getDate() - 30);
     const dateTo = new Date();
 
     const transactionsResponse = await fetch(`${belvoBaseUrl}/api/transactions/`, {
       method: "POST",
       headers: {
         "Authorization": `Basic ${belvoAuth}`,
         "Content-Type": "application/json",
       },
       body: JSON.stringify({
         link: cuenta.belvo_link_id,
         date_from: dateFrom.toISOString().split("T")[0],
         date_to: dateTo.toISOString().split("T")[0],
       }),
     });
 
     if (!transactionsResponse.ok) {
       const errorData = await transactionsResponse.text();
       console.error("Belvo API error:", errorData);
       throw new Error("Error al obtener transacciones de Belvo");
     }
 
     const transactions = await transactionsResponse.json();
 
     // Insert new transactions
     let insertedCount = 0;
     for (const tx of transactions) {
       // Check if transaction already exists
       const { data: existing } = await supabase
         .from("movimientos_bancarios")
         .select("id")
         .eq("belvo_transaction_id", tx.id)
         .single();
 
       if (!existing) {
         const { error: insertError } = await supabase
           .from("movimientos_bancarios")
           .insert({
             cuenta_bancaria_id: cuenta_bancaria_id,
             belvo_transaction_id: tx.id,
             fecha: tx.value_date || tx.accounting_date,
             concepto: tx.description || "Sin descripción",
             referencia: tx.reference || null,
             monto: Math.round(tx.amount * 100), // Convert to cents
             saldo: tx.balance ? Math.round(tx.balance * 100) : null,
             conciliado: false,
           });
 
         if (!insertError) {
           insertedCount++;
         }
       }
     }
 
     // Update last sync timestamp and balance
     const latestBalance = transactions.length > 0 && transactions[0].balance
       ? Math.round(transactions[0].balance * 100)
       : cuenta.saldo_actual;
 
     await supabase
       .from("cuentas_bancarias")
       .update({
         ultima_sincronizacion: new Date().toISOString(),
         saldo_actual: latestBalance,
       })
       .eq("id", cuenta_bancaria_id);
 
     return new Response(
       JSON.stringify({
         success: true,
         message: `Sincronización completada. ${insertedCount} nuevos movimientos.`,
         transactions_synced: insertedCount,
       }),
       { headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
  } catch (error: unknown) {
    console.error("Error syncing transactions:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
       { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
   }
 });