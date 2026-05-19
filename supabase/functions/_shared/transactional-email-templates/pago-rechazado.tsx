import * as React from 'npm:react@18.3.1'
import {
  Body, Container, Head, Heading, Hr, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'Torneos Masters del Golfo'
const MIDNIGHT = '#183250'
const CREAM = '#F1CE81'

interface PagoRechazadoProps {
  tipo?: 'captura' | 'inscripcion' | 'polla'
  equipoNombre?: string
  motivo?: string
  detalles?: string
}

const TIPO_LABELS: Record<string, string> = {
  captura: 'Captura',
  inscripcion: 'Inscripción',
  polla: 'Polla',
}

const PagoRechazadoEmail = ({
  tipo = 'inscripcion',
  equipoNombre = 'Equipo',
  motivo = '',
  detalles = '',
}: PagoRechazadoProps) => {
  const tipoLabel = TIPO_LABELS[tipo] || 'Solicitud'
  return (
    <Html lang="es" dir="ltr">
      <Head />
      <Preview>{tipoLabel} rechazada — {equipoNombre}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={header}>
            <Heading style={h1}>{tipoLabel} Rechazada</Heading>
            <Text style={headerSubtitle}>{SITE_NAME}</Text>
          </Section>
          <Section style={content}>
            <Text style={greeting}>Hola equipo <strong>{equipoNombre}</strong>,</Text>
            <Text style={para}>
              Lamentamos informarte que tu {tipoLabel.toLowerCase()} ha sido rechazada.
            </Text>
            {detalles && (
              <Text style={para}><strong>Detalle:</strong> {detalles}</Text>
            )}
            <Section style={reasonBox}>
              <Text style={reasonTitle}>Motivo del rechazo</Text>
              <Text style={reasonText}>{motivo}</Text>
            </Section>
            <Text style={para}>
              Si tienes dudas, por favor contacta a los organizadores del torneo.
            </Text>
            <Hr style={hr} />
            <Text style={footerSmall}>{SITE_NAME} © {new Date().getFullYear()}</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: PagoRechazadoEmail,
  subject: (data: Record<string, any>) => {
    const label = TIPO_LABELS[data?.tipo] || 'Solicitud'
    return `${label} Rechazada — ${SITE_NAME}`
  },
  displayName: 'Notificación de rechazo',
  previewData: {
    tipo: 'inscripcion',
    equipoNombre: 'Los Tiburones',
    motivo: 'El comprobante de pago no coincide con el monto registrado.',
    detalles: 'Inscripción Marlin',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 }
const container = { maxWidth: '600px', margin: '0 auto', padding: '0' }
const header = { backgroundColor: MIDNIGHT, padding: '32px 24px', textAlign: 'center' as const, borderRadius: '8px 8px 0 0' }
const h1 = { color: CREAM, margin: 0, fontSize: '24px', fontWeight: 'bold' as const }
const headerSubtitle = { color: '#ffffff', margin: '8px 0 0', fontSize: '14px', opacity: 0.85 }
const content = { padding: '24px' }
const greeting = { fontSize: '16px', color: MIDNIGHT, margin: '0 0 12px' }
const para = { fontSize: '14px', color: '#374151', lineHeight: 1.6, margin: '0 0 12px' }
const reasonBox = { backgroundColor: '#fef2f2', borderLeft: '4px solid #dc2626', padding: '16px', margin: '20px 0', borderRadius: '4px' }
const reasonTitle = { fontSize: '14px', fontWeight: 'bold' as const, color: '#991b1b', margin: '0 0 6px' }
const reasonText = { fontSize: '14px', color: '#374151', margin: 0, lineHeight: 1.5 }
const hr = { borderColor: '#e5e7eb', margin: '24px 0 16px' }
const footerSmall = { fontSize: '12px', color: '#9ca3af', margin: 0, textAlign: 'center' as const }
