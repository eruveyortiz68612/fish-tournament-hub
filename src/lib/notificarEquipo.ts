import { supabase } from "@/integrations/supabase/client";

export type AvisoEquipo = {
  equipoId: string | null | undefined;
  titulo: string;
  mensaje: string;
  tipo?: string;
  url?: string;
};

/**
 * Avisa a un equipo desde el módulo de jueceo:
 * 1) crea la notificación in-app (campanita) para todos sus integrantes
 * 2) envía la notificación push a quienes la tengan activada
 *
 * Devuelve un mensaje de error legible cuando no se pudo avisar, para que
 * el juez lo vea en pantalla en lugar de que el aviso se pierda en silencio.
 */
export async function notificarEquipo({ equipoId, titulo, mensaje, tipo = "jueceo", url = "/leaderboard" }: AvisoEquipo): Promise<string | null> {
  if (!equipoId) return "No se pudo identificar al equipo para avisarle.";

  try {
    const { data, error } = await supabase.functions.invoke("notificar-equipo", {
      body: { equipo_id: equipoId, titulo, mensaje, tipo, url },
    });
    if (!error && data?.ok) return null;

    // Respaldo: al menos dejar el aviso en la campanita de la app.
    const { error: insertError } = await supabase.from("notificaciones").insert({
      equipo_id: equipoId,
      tipo,
      titulo,
      mensaje,
    });
    if (insertError) return insertError.message;
    return null;
  } catch (e) {
    const { error: insertError } = await supabase.from("notificaciones").insert({
      equipo_id: equipoId,
      tipo,
      titulo,
      mensaje,
    });
    if (insertError) return insertError.message;
    return null;
  }
}

/** Avisa a varios equipos y devuelve cuántos fallaron. */
export async function notificarEquipos(avisos: AvisoEquipo[]): Promise<number> {
  const results = await Promise.all(avisos.map((a) => notificarEquipo(a)));
  return results.filter(Boolean).length;
}
