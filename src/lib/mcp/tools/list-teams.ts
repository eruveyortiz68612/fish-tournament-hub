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
  name: "list_teams",
  title: "List teams",
  description: "Lists teams (equipos). Optionally filter by torneo_id; defaults to the active tournament.",
  inputSchema: {
    torneo_id: z.string().uuid().optional().describe("Tournament UUID. Omit to use the active tournament."),
    limit: z.number().int().min(1).max(200).optional().describe("Max rows to return (default 100)."),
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
      .from("equipos")
      .select("*")
      .eq("torneo_id", tId)
      .limit(limit ?? 100);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data) }],
      structuredContent: { teams: data },
    };
  },
});
