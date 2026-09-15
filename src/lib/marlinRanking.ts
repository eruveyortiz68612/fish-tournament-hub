const foldSpecies = (value: string | null | undefined) =>
  (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

export const normalizeMarlinSpecies = (value: string | null | undefined) => {
  const species = foldSpecies(value);
  if (["marlin", "marlin azul", "blue marlin"].includes(species)) return "Marlín Azul";
  if (["pez vela", "sailfish"].includes(species)) return "Pez Vela";
  if (species.includes("atun") || species.includes("tuna") || species.includes("yellowfin")) {
    return "Atún Aleta Amarilla";
  }
  if (species.includes("dorado") || species.includes("mahi")) return "Dorado";
  if (species.includes("wahoo") || species.includes("peto")) return "Wahoo";
  return value?.trim() || "";
};

export const isMarlinAzul = (value: string | null | undefined) =>
  normalizeMarlinSpecies(value) === "Marlín Azul";

export const isEspecieVarias = (value: string | null | undefined) =>
  ["Atún Aleta Amarilla", "Dorado", "Wahoo"].includes(normalizeMarlinSpecies(value));

export const getMarlinPesoKg = (capture: { peso_kg?: number | null; peso_lb?: number | null }) => {
  const kg = capture.peso_kg != null
    ? Number(capture.peso_kg)
    : capture.peso_lb != null
      ? Number(capture.peso_lb) / 2.20462
      : 0;
  return Number.isFinite(kg) ? kg : 0;
};

export const getMarlinReleasePoints = (
  species: string | null | undefined,
  tagged: boolean,
) => {
  let points = 0;
  if (isMarlinAzul(species)) points = 300;
  else if (normalizeMarlinSpecies(species) === "Pez Vela") points = 100;
  return points + (tagged ? 10 : 0);
};