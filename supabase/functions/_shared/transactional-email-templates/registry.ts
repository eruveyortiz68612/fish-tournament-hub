/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'

export interface TemplateEntry {
  component: React.ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  to?: string
  displayName?: string
  previewData?: Record<string, any>
}

import { template as inscripcionConfirmacion } from './inscripcion-confirmacion.tsx'
import { template as pagoRechazado } from './pago-rechazado.tsx'
import { template as pagoNoCompletado } from './pago-no-completado.tsx'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'inscripcion-confirmacion': inscripcionConfirmacion,
  'pago-rechazado': pagoRechazado,
  'pago-no-completado': pagoNoCompletado,
}
