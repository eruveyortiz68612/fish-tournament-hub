import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'Torneos Masters del Golfo'
const MIDNIGHT = '#183250'
const CREAM = '#F1CE81'
const REINTENTO_URL = 'https://torneosmastersdelgolfo.lovable.app/inscripcion/pendiente'

interface PagoNoCompletadoProps {
  nombreEquipo?: string
  monto?: number // cents
}

const PagoNoCompletadoEmail = ({
  nombreEquipo = 'Equipo',
  monto,
}: PagoNoCompletadoProps) => {
  const montoTxt = monto
    ? `$${(monto / 100).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN`
    : 'el monto correspondiente'
  return (
    <Html lang="es" dir="ltr">
      <Head />
      <Preview>Tu pago no se completó — reintenta tu inscripción</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={header}>
            <Heading style={h1}>Tu pago no se completó</Heading>
            <Text style={headerSubtitle}>{SITE_NAME}</Text>
          </Section>
          <Section style={content}>
            <Text style={greeting}>Hola <strong>{nombreEquipo}</strong>,</Text>
            <Text style={para}>
              Detectamos que tu intento de inscripción al torneo no se procesó correctamente en nuestro sistema de cobros.
              <strong> No se realizó ningún cargo a tu tarjeta</strong>, pero tu inscripción quedó marcada como <strong>PENDIENTE DE PAGO</strong>.
            </Text>
            <Section style={alert}>
              <Text style={alertText}>
                <strong>Acción requerida:</strong> Para completar tu inscripción, ingresa a la app, ve a
                <strong> "Inscripción Pendiente"</strong> y reintenta el pago de {montoTxt}.
              </Text>
            </Section>
            <Section style={ctaBox}>
              <Button href={REINTENTO_URL} style={button}>Reintentar mi pago</Button>
            </Section>
            <Text style={para}>
              Si ya intentaste pagar varias veces o tienes alguna duda, responde a este correo o contáctanos por WhatsApp.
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
  component: PagoNoCompletadoEmail,
  subject: 'Tu pago no se completó — Reintenta tu inscripción',
  displayName: 'Pago no completado',
  previewData: {
    nombreEquipo: 'Los Tiburones',
    monto: 1000000,
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 }
const container = { maxWidth: '600px', margin: '0 auto' }
const header = { backgroundColor: MIDNIGHT, padding: '32px 24px', textAlign: 'center' as const, borderRadius: '8px 8px 0 0' }
const h1 = { color: CREAM, margin: 0, fontSize: '24px', fontWeight: 'bold' as const }
const headerSubtitle = { color: '#ffffff', margin: '8px 0 0', fontSize: '14px', opacity: 0.85 }
const content = { padding: '24px' }
const greeting = { fontSize: '16px', color: MIDNIGHT, margin: '0 0 12px' }
const para = { fontSize: '14px', color: '#374151', lineHeight: 1.6, margin: '0 0 12px' }
const alert = { backgroundColor: '#FEF3C7', borderLeft: '4px solid #F59E0B', padding: '16px', margin: '20px 0', borderRadius: '4px' }
const alertText = { fontSize: '14px', color: '#374151', margin: 0, lineHeight: 1.5 }
const ctaBox = { textAlign: 'center' as const, margin: '24px 0' }
const button = { backgroundColor: MIDNIGHT, color: CREAM, padding: '12px 28px', borderRadius: '6px', textDecoration: 'none', fontWeight: 'bold' as const, fontSize: '14px', display: 'inline-block' }
const hr = { borderColor: '#e5e7eb', margin: '24px 0 16px' }
const footerSmall = { fontSize: '12px', color: '#9ca3af', margin: 0, textAlign: 'center' as const }
