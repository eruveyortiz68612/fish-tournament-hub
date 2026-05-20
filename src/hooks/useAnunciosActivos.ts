import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export type AnuncioTipo = "logo" | "promo" | "anuncio" | "modal";
export type AnuncioUbicacion = "home" | "strip" | "leaderboard" | "pantalla" | "modal";
export type NivelPatrocinio = "diamante" | "oro" | "plata" | "bronce";

export interface Anuncio {
  id: string;
  tipo: AnuncioTipo;
  titulo: string;
  descripcion: string | null;
  imagen_url: string | null;
  cta_texto: string | null;
  cta_url: string | null;
  sponsor_id: string | null;
  nivel_patrocinio: NivelPatrocinio | null;
  ubicaciones: string[];
  fecha_inicio: string;
  fecha_fin: string;
  prioridad: number;
  activo: boolean;
  impresiones: number;
  clicks: number;
}

export function useAnunciosActivos(ubicacion: AnuncioUbicacion) {
  const [anuncios, setAnuncios] = useState<Anuncio[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from("anuncios_inapp" as any)
        .select("*")
        .eq("activo", true)
        .contains("ubicaciones", [ubicacion])
        .lte("fecha_inicio", nowIso)
        .gte("fecha_fin", nowIso)
        .order("prioridad", { ascending: false })
        .order("created_at", { ascending: false });

      if (!cancelled) {
        if (!error && data) setAnuncios(data as unknown as Anuncio[]);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ubicacion]);

  return { anuncios, loading };
}

export async function trackImpresion(id: string) {
  try {
    await supabase.rpc("increment_anuncio_impresion" as any, { _id: id });
  } catch (e) {
    /* silent */
  }
}

export async function trackClick(id: string) {
  try {
    await supabase.rpc("increment_anuncio_click" as any, { _id: id });
  } catch (e) {
    /* silent */
  }
}

export function useTrackClick() {
  return useCallback((id: string, url: string | null) => {
    void trackClick(id);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }, []);
}
