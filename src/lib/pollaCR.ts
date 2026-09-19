import { supabase } from "@/integrations/supabase/client";

/** Polla Marlín C&R (única polla que habilita liberaciones en MARLIN). */
export const POLLA_CR_ID = "a84670f2-45b8-45a6-991a-c14ce92dc5bb";

export const MENSAJE_SIN_POLLA_CR =
  "Este equipo no está participando en la polla Marlín C&R, por lo que no puede registrar liberaciones.";

/**
 * Indica si un equipo tiene la polla C&R activa y pagada en el torneo dado.
 * Solo aplica a torneos MARLIN; en otras modalidades siempre devuelve true.
 */
export async function equipoTienePollaCR(
  equipoId: string,
  torneoId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("inscripcion_pollas")
    .select("id, inscripciones!inner(equipo_id, torneo_id, estado_pago)")
    .eq("polla_id", POLLA_CR_ID)
    .eq("estado", "activa")
    .eq("inscripciones.equipo_id", equipoId)
    .eq("inscripciones.torneo_id", torneoId)
    .eq("inscripciones.estado_pago", "PAGADO")
    .limit(1);

  if (error) {
    console.error("[pollaCR] error verificando polla C&R", error);
    return false;
  }
  return (data?.length ?? 0) > 0;
}
