import { auth, defineMcp } from "@lovable.dev/mcp-js";
import getActiveTournament from "./tools/get-active-tournament";
import listTeams from "./tools/list-teams";
import getLeaderboard from "./tools/get-leaderboard";
import whoami from "./tools/whoami";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "masters-del-golfo-mcp",
  title: "Masters del Golfo MCP",
  version: "0.1.0",
  instructions:
    "Herramientas del torneo de pesca Masters del Golfo. Consulta torneo activo, equipos, leaderboard e identidad del usuario autenticado. Todas las lecturas respetan RLS según el rol del usuario.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [whoami, getActiveTournament, listTeams, getLeaderboard],
});
