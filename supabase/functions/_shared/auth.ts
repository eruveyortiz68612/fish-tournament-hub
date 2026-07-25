import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export type StaffRole = "ADMIN" | "FINANZAS" | "JUEZ" | "OPERACIONES" | "MARKETING";

export interface AuthContext {
  userId: string | null;
  roles: string[];
  isStaff: boolean;
}

export async function getAuthContext(
  req: Request,
  requiredRoles?: StaffRole[],
): Promise<AuthContext> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return { userId: null, roles: [], isStaff: false };
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error } = await userClient.auth.getUser();
  if (error || !user) {
    return { userId: null, roles: [], isStaff: false };
  }

  const svc = createClient(supabaseUrl, supabaseServiceKey);
  const { data: roleRows } = await svc
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  const roles = (roleRows || []).map((r: any) => r.role as string);

  const staffSet = new Set(requiredRoles ?? ["ADMIN", "FINANZAS", "JUEZ", "OPERACIONES", "MARKETING"]);
  const isStaff = roles.some((r) => staffSet.has(r as StaffRole));
  return { userId: user.id, roles, isStaff };
}

export async function isTeamMember(
  userId: string,
  equipoId: string,
): Promise<boolean> {
  const svc = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const { data } = await svc
    .from("participantes")
    .select("user_id")
    .eq("equipo_id", equipoId)
    .eq("user_id", userId)
    .limit(1);
  return !!(data && data.length > 0);
}
