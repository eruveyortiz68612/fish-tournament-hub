import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Modo Prueba (solo staff).
 * Cuando está activo, la app apunta a un torneo marcado como `es_prueba`.
 * Es una preferencia local del dispositivo: no afecta a ningún otro usuario
 * ni a los datos de producción.
 */

const MODE_KEY = "mdg-test-mode";
const TORNEO_KEY = "mdg-test-torneo-id";
export const TEST_MODE_EVENT = "mdg-test-mode-change";

export function getTestTorneoId(): string | null {
  try {
    return localStorage.getItem(TORNEO_KEY);
  } catch {
    return null;
  }
}

export function isTestMode(): boolean {
  try {
    return localStorage.getItem(MODE_KEY) === "1" && !!getTestTorneoId();
  } catch {
    return false;
  }
}

export function setTestMode(enabled: boolean, torneoId?: string | null) {
  try {
    if (enabled && torneoId) {
      localStorage.setItem(MODE_KEY, "1");
      localStorage.setItem(TORNEO_KEY, torneoId);
    } else {
      localStorage.removeItem(MODE_KEY);
      localStorage.removeItem(TORNEO_KEY);
    }
  } catch {
    /* ignore */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(TEST_MODE_EVENT));
  }
}

/** Hook reactivo: { active, torneoId } */
export function useTestMode() {
  const [value, setValue] = useState(() => ({
    active: isTestMode(),
    torneoId: getTestTorneoId(),
  }));

  useEffect(() => {
    const update = () => setValue({ active: isTestMode(), torneoId: getTestTorneoId() });
    window.addEventListener(TEST_MODE_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(TEST_MODE_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return value;
}

/**
 * Devuelve el torneo con el que debe trabajar la app:
 * - Modo prueba activo: el torneo de prueba seleccionado.
 * - Normal: el torneo real vigente (activo, no finalizado, no de prueba).
 */
export async function fetchTorneoVigente(select = "*"): Promise<any | null> {
  const testId = isTestMode() ? getTestTorneoId() : null;

  if (testId) {
    const { data } = await supabase
      .from("torneos")
      .select(select)
      .eq("id", testId)
      .maybeSingle();
    if (data) return data as any;
    // El torneo de prueba ya no existe: apagar el modo para no dejar la app en limbo.
    setTestMode(false);
  }

  const { data } = await supabase
    .from("torneos")
    .select(select)
    .eq("activo", true)
    .eq("finalizado", false)
    .eq("es_prueba", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (data as any) || null;
}

/**
 * Lista de torneos que deben mostrarse en pantallas con selector.
 * En modo normal excluye los de prueba; en modo prueba deja solo el seleccionado
 * más los reales (para poder comparar sin perder contexto).
 */
export function filterTorneosVisibles<T extends { id: string; es_prueba?: boolean | null }>(
  torneos: T[]
): T[] {
  const testId = isTestMode() ? getTestTorneoId() : null;
  return torneos.filter((t) => !t.es_prueba || t.id === testId);
}
