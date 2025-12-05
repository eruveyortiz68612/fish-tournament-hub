import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CreatePriceRequest {
  productName: string;
  amount: number; // Amount in cents (MXN)
  description?: string;
  metadata?: Record<string, string>;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      throw new Error("STRIPE_SECRET_KEY no está configurado");
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: "2025-08-27.basil",
    });

    const { productName, amount, description, metadata }: CreatePriceRequest = await req.json();

    if (!productName || !amount) {
      throw new Error("productName y amount son requeridos");
    }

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
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
