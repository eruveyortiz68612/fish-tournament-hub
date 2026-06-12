import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Aviso = {
  id: string;
  titulo: string;
  cuerpo: string;
  imagen_url: string | null;
  cta_texto: string | null;
  cta_url: string | null;
  prioridad: "normal" | "alta" | "urgente";
  audiencia: "global" | "modalidad" | "equipo" | "rol";
  audiencia_valor: string | null;
  publicar_en: string;
  expira_en: string | null;
  estado: "borrador" | "publicado" | "archivado";
  push_enviado: boolean;
  created_at: string;
};

export type Reaccion = { id: string; aviso_id: string; user_id: string; emoji: string };

export function useAvisos() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [lecturas, setLecturas] = useState<Set<string>>(new Set());
  const [reacciones, setReacciones] = useState<Reaccion[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id ?? null);

      const [{ data: av }, { data: lec }, { data: rx }] = await Promise.all([
        supabase.from("avisos").select("*").order("publicar_en", { ascending: false }).limit(50),
        user ? supabase.from("avisos_lecturas").select("aviso_id").eq("user_id", user.id) : Promise.resolve({ data: [] as any[] }),
        supabase.from("avisos_reacciones").select("*"),
      ]);
      setAvisos((av ?? []) as Aviso[]);
      setLecturas(new Set((lec ?? []).map((l: any) => l.aviso_id)));
      setReacciones((rx ?? []) as Reaccion[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const ch = supabase
      .channel("avisos-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "avisos" }, () => fetchAll())
      .on("postgres_changes", { event: "*", schema: "public", table: "avisos_reacciones" }, () => fetchAll())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [fetchAll]);

  const marcarLeido = useCallback(async (aviso_id: string) => {
    if (!userId || lecturas.has(aviso_id)) return;
    setLecturas((p) => new Set(p).add(aviso_id));
    await supabase.from("avisos_lecturas").upsert({ aviso_id, user_id: userId }, { onConflict: "aviso_id,user_id" });
  }, [userId, lecturas]);

  const toggleReaccion = useCallback(async (aviso_id: string, emoji: string) => {
    if (!userId) return;
    const existing = reacciones.find(r => r.aviso_id === aviso_id && r.user_id === userId && r.emoji === emoji);
    if (existing) {
      await supabase.from("avisos_reacciones").delete().eq("id", existing.id);
    } else {
      await supabase.from("avisos_reacciones").insert({ aviso_id, user_id: userId, emoji });
    }
  }, [userId, reacciones]);

  const noLeidos = avisos.filter(a => a.estado === "publicado" && !lecturas.has(a.id)).length;

  return { avisos, lecturas, reacciones, loading, userId, marcarLeido, toggleReaccion, noLeidos, refetch: fetchAll };
}
