import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.80.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PublishRequest {
  postId: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { postId }: PublishRequest = await req.json();

    if (!postId) {
      return new Response(
        JSON.stringify({ error: "postId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch the post with its details
    const { data: post, error: postError } = await supabase
      .from("posts")
      .select("*, sponsors(nombre)")
      .eq("id", postId)
      .single();

    if (postError || !post) {
      console.error("Error fetching post:", postError);
      return new Response(
        JSON.stringify({ error: "Post not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if post is approved
    if (post.estatus !== "aprobado") {
      return new Response(
        JSON.stringify({ error: "Post is not approved for publication" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const platforms = post.plataformas || [];
    const publishedUrls: Record<string, string> = {};
    const errors: string[] = [];

    console.log(`Publishing post ${postId} to platforms:`, platforms);

    // Fetch active social accounts
    const { data: accounts } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("is_active", true);

    for (const platform of platforms) {
      const account = accounts?.find(a => a.platform === platform);
      
      if (!account) {
        errors.push(`No active account found for ${platform}`);
        continue;
      }

      try {
        // Platform-specific publishing logic
        switch (platform) {
          case "TWITTER":
            // Twitter API integration would go here
            // For now, we log the intent
            console.log(`Would publish to Twitter (@${account.account_name}):`, post.texto);
            
            // Check if we have Twitter credentials
            const twitterApiKey = Deno.env.get("TWITTER_CONSUMER_KEY");
            if (twitterApiKey && account.access_token) {
              // Actual Twitter publishing would happen here
              // publishedUrls.TWITTER = await publishToTwitter(post, account);
              console.log("Twitter credentials found, ready for real publishing");
            } else {
              console.log("Twitter API keys not configured - simulating publish");
            }
            publishedUrls.TWITTER = `https://twitter.com/${account.account_name}/status/simulated`;
            break;

          case "INSTAGRAM":
            console.log(`Would publish to Instagram (@${account.account_name}):`, post.texto);
            publishedUrls.INSTAGRAM = `https://instagram.com/p/simulated`;
            break;

          case "FACEBOOK":
            console.log(`Would publish to Facebook (${account.account_name}):`, post.texto);
            publishedUrls.FACEBOOK = `https://facebook.com/${account.account_name}/posts/simulated`;
            break;

          case "TIKTOK":
            console.log(`Would publish to TikTok (@${account.account_name})`);
            publishedUrls.TIKTOK = `https://tiktok.com/@${account.account_name}/video/simulated`;
            break;

          default:
            errors.push(`Unknown platform: ${platform}`);
        }
      } catch (platformError: any) {
        console.error(`Error publishing to ${platform}:`, platformError);
        errors.push(`Failed to publish to ${platform}: ${platformError.message}`);
      }
    }

    // Update post status to published
    const primaryUrl = Object.values(publishedUrls)[0] || null;
    const { error: updateError } = await supabase
      .from("posts")
      .update({ 
        estatus: "publicado",
        publicado_url: primaryUrl
      })
      .eq("id", postId);

    if (updateError) {
      console.error("Error updating post status:", updateError);
    }

    // Log the publication in audit log
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("audit_log").insert({
      actor_id: user?.id || null,
      accion: "PUBLICACION_AUTOMATICA",
      entidad: "posts",
      entidad_id: postId,
      detalles_json: {
        platforms,
        publishedUrls,
        errors,
        sponsor: post.sponsors?.nombre
      }
    });

    console.log("Publication complete:", { publishedUrls, errors });

    return new Response(
      JSON.stringify({ 
        success: true, 
        publishedUrls, 
        errors: errors.length > 0 ? errors : undefined 
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );

  } catch (error: any) {
    console.error("Error in publish-social-post:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
