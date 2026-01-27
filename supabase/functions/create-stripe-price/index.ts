import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Input validation schema
const createPriceSchema = z.object({
  productName: z.string().min(1, "Product name is required").max(100, "Product name too long"),
  amount: z.number().int("Amount must be an integer").positive("Amount must be positive").max(99999999, "Amount exceeds maximum"),
  description: z.string().max(500, "Description too long").optional(),
  metadata: z.record(z.string()).optional()
});

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      console.error("[CREATE-STRIPE-PRICE] No authorization header");
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Verify user token
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims?.sub) {
      console.error("[CREATE-STRIPE-PRICE] Invalid token:", claimsError);
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = claimsData.claims.sub;

    // Verify ADMIN role using service client
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);
    const { data: roles, error: roleError } = await serviceClient
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'ADMIN');

    if (roleError || !roles || roles.length === 0) {
      console.error("[CREATE-STRIPE-PRICE] User lacks ADMIN role:", userId);
      return new Response(
        JSON.stringify({ success: false, error: 'Requires ADMIN role' }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[CREATE-STRIPE-PRICE] Authorized ADMIN user: ${userId}`);

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      throw new Error("STRIPE_SECRET_KEY no está configurado");
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: "2025-08-27.basil",
    });

    // Parse and validate input
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid JSON body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const parseResult = createPriceSchema.safeParse(body);
    if (!parseResult.success) {
      console.error("Input validation failed:", parseResult.error.issues);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "Invalid input", 
          details: parseResult.error.issues.map(i => i.message)
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { productName, amount, description, metadata } = parseResult.data;

    console.log(`[CREATE-STRIPE-PRICE] Creando producto: ${productName}, monto: ${amount} centavos MXN`);

    // Create a Stripe product
    const product = await stripe.products.create({
      name: productName,
      description: description || undefined,
      metadata: metadata || {},
    });

    console.log(`[CREATE-STRIPE-PRICE] Producto creado: ${product.id}`);

    // Create a one-time price for the product
    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: amount,
      currency: "mxn",
    });

    console.log(`[CREATE-STRIPE-PRICE] Precio creado: ${price.id}`);

    return new Response(
      JSON.stringify({
        success: true,
        productId: product.id,
        priceId: price.id,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("[CREATE-STRIPE-PRICE] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Operation failed" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
