// Tournament modality configuration

export type ModalidadTorneo = 'MARLIN' | 'JUNIOR' | 'SABALO';

export const ESPECIES_JUNIOR: { especie: string; puntos: number }[] = [
  { especie: 'Sábalo', puntos: 50 },
  { especie: 'Túnidos', puntos: 40 },
  { especie: 'Peto', puntos: 30 },
  { especie: 'Robalo', puntos: 25 },
  { especie: 'Jurel', puntos: 20 },
  { especie: 'Barracuda', puntos: 15 },
  { especie: 'Bonito', puntos: 10 },
  { especie: 'Bagre', puntos: 5 },
];

export const MODALIDADES_PARTICIPACION_JUNIOR = [
  { value: 'muro', label: 'Pesca desde muro' },
  { value: 'lancha', label: 'Pesca desde lancha' },
];

export function getPuntosJunior(especie: string): number {
  const found = ESPECIES_JUNIOR.find(
    (e) => e.especie.toLowerCase() === especie.toLowerCase()
  );
  return found?.puntos ?? 0;
}

export function esModalidadSabalo(modalidad?: string | null): boolean {
  return modalidad === 'SABALO';
}


export function getModalidadLabel(modalidad: ModalidadTorneo): string {
  switch (modalidad) {
    case 'MARLIN': return 'Marlín';
    case 'JUNIOR': return 'Junior';
    case 'SABALO': return 'Sábalo';
    default: return modalidad;
  }
}

export function getModalidadColor(modalidad: ModalidadTorneo): string {
  switch (modalidad) {
    case 'MARLIN': return 'bg-blue-500';
    case 'JUNIOR': return 'bg-green-500';
    case 'SABALO': return 'bg-amber-500';
    default: return 'bg-muted';
  }
}
