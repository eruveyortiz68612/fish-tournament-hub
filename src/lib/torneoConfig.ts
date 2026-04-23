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

// ============================================================
// Stripe MX — comisiones para estimar el neto cuando el
// balance_transaction aún no está propagado en la API.
// ============================================================
export const STRIPE_FEE_RATE = 0.036; // 3.6% para tarjetas MX
export const STRIPE_FEE_FIXED = 300;  // $3.00 MXN en centavos
export const STRIPE_FEE_IVA = 0.16;   // 16% IVA sobre la comisión

/**
 * Estima el neto que Stripe depositará para un cobro dado el bruto.
 * Todos los montos en centavos.
 */
export function estimarNetoStripe(brutoCentavos: number): number {
  if (!brutoCentavos || brutoCentavos <= 0) return 0;
  const fee = brutoCentavos * STRIPE_FEE_RATE + STRIPE_FEE_FIXED;
  const feeConIva = fee * (1 + STRIPE_FEE_IVA);
  return Math.max(0, Math.round(brutoCentavos - feeConIva));
}

/**
 * Mapea el estado del cargo de Stripe a una etiqueta legible y color.
 */
export type StripeChargeStatusInfo = {
  label: string;
  variant: 'success' | 'warning' | 'destructive' | 'info' | 'muted';
};

export function getStripeChargeStatusInfo(
  status: string | null | undefined,
  hasError?: boolean,
  notFound?: boolean
): StripeChargeStatusInfo {
  if (notFound) return { label: 'No encontrado', variant: 'destructive' };
  if (hasError) return { label: 'Error', variant: 'muted' };
  switch (status) {
    case 'succeeded':           return { label: 'Cobrado', variant: 'success' };
    case 'pending':             return { label: 'Pendiente', variant: 'warning' };
    case 'processing':          return { label: 'Procesando', variant: 'info' };
    case 'requires_action':     return { label: 'Requiere acción', variant: 'warning' };
    case 'requires_payment_method': return { label: 'Sin método', variant: 'destructive' };
    case 'requires_confirmation':   return { label: 'Sin confirmar', variant: 'warning' };
    case 'requires_capture':    return { label: 'Sin capturar', variant: 'warning' };
    case 'canceled':            return { label: 'Cancelado', variant: 'destructive' };
    case 'failed':              return { label: 'Falló', variant: 'destructive' };
    default:                    return { label: status || '?', variant: 'muted' };
  }
}

/** Estados del charge en los que el dinero NO llegará (no suma a totales). */
export const STRIPE_FAILED_STATUSES = new Set([
  'canceled',
  'failed',
  'requires_payment_method',
]);
