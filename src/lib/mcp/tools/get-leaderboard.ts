declare const process: { env: Record<string, string> };
import { createClient } from "@supabase/supabase-js";
import { defineTool, type ToolContext } from "@lovable.dev/mcp-js";
import { z } from "zod";

function sb(ctx: ToolContext) {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${ctx.getToken()}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export default defineTool({
  name: "get_leaderboard",
  title: "Get leaderboard",
  description: "Returns validated captures ordered by points (leaderboard). Optionally filter by torneo_id.",
  inputSchema: {
    torneo_id: z.string().uuid().optional(),
    limit: z.number().int().min(1).max(200).optional(),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ torneo_id, limit }, ctx) => {
    if (!ctx.isAuthenticated()) {
      return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    }
    const client = sb(ctx);
    let tId = torneo_id;
    if (!tId) {
      const { data: t } = await client.from("torneos").select("id").eq("activo", true).maybeSingle();
      tId = t?.id;
    }
    if (!tId) return { content: [{ type: "text", text: "No active tournament" }], isError: true };
    const { data, error } = await client
      .from("capturas")
      .select("id, equipo_id, participante_id, especie, peso, longitud, puntos, tipo, estado, created_at")
      .eq("torneo_id", tId)
      .eq("estado", "VALIDADA")
      .order("puntos", { ascending: false })
      .limit(limit ?? 50);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data) }],
      structuredContent: { captures: data },
    };
  },
});
