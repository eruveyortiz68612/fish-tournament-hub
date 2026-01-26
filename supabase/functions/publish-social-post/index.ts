import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.80.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// UUID regex pattern for validation
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Input validation schema
const publishRequestSchema = z.object({
  postId: z.string().regex(uuidRegex, "Invalid UUID format for postId")
});

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      console.error('Auth error:', userError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Use service role for role checks and operations
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user has MARKETING or ADMIN role
    const { data: roles, error: rolesError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['ADMIN', 'MARKETING']);

    if (rolesError || !roles || roles.length === 0) {
      console.error('Role check failed:', rolesError);
      return new Response(
        JSON.stringify({ error: 'Forbidden: Requires MARKETING or ADMIN role' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`User ${user.id} authorized with roles:`, roles.map(r => r.role));

    // Parse and validate input
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ error: "Invalid JSON body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const parseResult = publishRequestSchema.safeParse(body);
    if (!parseResult.success) {
      console.error("Input validation failed:", parseResult.error.issues);
      return new Response(
        JSON.stringify({ 
          error: "Invalid input", 
          details: parseResult.error.issues.map(i => i.message)
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { postId } = parseResult.data;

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

    // Log the publication in audit log with authenticated user
    await supabase.from("audit_log").insert({
      actor_id: user.id,
      accion: "PUBLICACION_SOCIAL",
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
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
