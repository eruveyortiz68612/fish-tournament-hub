import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ONE_TIME_TOKEN = "b7f3c9d1-4a20-4b8e-9c1f-2e6a7d5f81aa";

Deno.serve(async (req) => {
  try {
    const body = await req.json();
    if (body?.token !== ONE_TIME_TOKEN) {
      return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
    }
    const svc = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { error } = await svc.auth.admin.updateUserById(String(body.userId), {
      password: String(body.password),
      email_confirm: true,
    });
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }
    return new Response(JSON.stringify({ ok: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 });
  }
});
