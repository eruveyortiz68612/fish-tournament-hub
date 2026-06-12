// Sábalo (Tarpon) weight & scoring helpers
// Source: Ault & Luo (2013), Fisheries Research 139, Eq. 11 — ALE model
// Units: L (largo) and G (contorno/girth) in cm, W in kg.
//
// W(kg) = 2.828
//       + 0.0000296 * G^2 * L
//       + 0.006123  * G * L
//       - 0.008284  * G^2
//       + 0.1845    * G
//       - 0.1943    * L

export const SABALO_LARGO_MIN = 25;
export const SABALO_LARGO_MAX = 235;
export const SABALO_CONTORNO_MIN = 10;
export const SABALO_CONTORNO_MAX = 150;

export function calcPesoSabaloKg(
  largoCm: number,
  contornoCm: number,
): number {
  const L = Number(largoCm);
  const G = Number(contornoCm);
  if (!Number.isFinite(L) || !Number.isFinite(G) || L <= 0 || G <= 0) return 0;
  const w =
    2.828 +
    0.0000296 * G * G * L +
    0.006123 * G * L -
    0.008284 * G * G +
    0.1845 * G -
    0.1943 * L;
  return Math.max(0, w);
}

export type TipoCapturaSabalo = "PESAJE" | "LIBERACION";

export function calcPuntosSabalo(
  tipo: TipoCapturaSabalo,
  pesoKg: number,
  tag: boolean,
  liberado: boolean = false,
): number {
  let puntos = 0;
  if (tipo === "LIBERACION") {
    puntos = 100;
  } else {
    // H&M / PESAJE: 1 pt por kg, truncado al PRIMER DECIMAL (ej. 12.37 → 12.3)
    puntos = Math.max(0, Math.floor((Number(pesoKg) || 0) * 10) / 10);
    // Bono +100 si tras el pesaje se liberó con éxito
    if (liberado) puntos += 100;
  }
  if (tag) puntos += 20;
  return puntos;
}

export function medidasSabaloFueraDeRango(
  largoCm: number,
  contornoCm: number,
): boolean {
  const L = Number(largoCm);
  const G = Number(contornoCm);
  if (!Number.isFinite(L) || !Number.isFinite(G)) return false;
  return (
    L < SABALO_LARGO_MIN ||
    L > SABALO_LARGO_MAX ||
    G < SABALO_CONTORNO_MIN ||
    G > SABALO_CONTORNO_MAX
  );
}

export const KG_TO_LB = 2.20462;

/**
 * Formatea puntos para mostrar en UI.
 * Sábalo: 1 decimal (ej. 185.3). Otras modalidades: entero.
 */
export function formatPuntos(
  valor: number | null | undefined,
  modalidad?: string | null,
): string {
  const n = Number(valor) || 0;
  return modalidad === "SABALO" ? n.toFixed(1) : String(Math.round(n));
}
