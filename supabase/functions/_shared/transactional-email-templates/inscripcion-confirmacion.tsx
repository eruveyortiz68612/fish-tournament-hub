import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Hr, Html, Img, Link, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'Torneos Masters del Golfo'
const MIDNIGHT = '#183250'
const CREAM = '#F1CE81'

interface PollaItem {
  nombre: string
  aporte: number // cents
}

interface InscripcionConfirmacionProps {
  equipoNombre?: string
  torneoNombre?: string
  torneoFechas?: string
  torneoSede?: string
  capitan?: string
  contacto?: string
  inscripcionId?: string
  totalCents?: number
  inscripcionCents?: number
  pollas?: PollaItem[]
  metodoPago?: string
  referencia?: string
  fecha?: string
  reciboUrl?: string
  qrCodeUrl?: string
}

const formatMXN = (cents: number) =>
  '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const InscripcionConfirmacionEmail = ({
  equipoNombre = 'Equipo',
  torneoNombre = 'Torneo',
  torneoFechas = '',
  torneoSede = '',
  capitan = '',
  contacto = '',
  inscripcionId = '',
  totalCents = 0,
  inscripcionCents = 0,
  pollas = [],
  metodoPago = '',
  referencia = '',
  fecha = '',
  reciboUrl = '',
  qrCodeUrl = '',
}: InscripcionConfirmacionProps) => (
  <Html lang="es" dir="ltr">
    <Head />
    <Preview>Recibo de inscripción — {torneoNombre}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Heading style={h1}>Recibo de Inscripción</Heading>
          <Text style={headerSubtitle}>{SITE_NAME}</Text>
        </Section>

        <Section style={content}>
          <Text style={greeting}>
            ¡Gracias por tu inscripción! Aquí está tu recibo oficial.
          </Text>

          {qrCodeUrl && reciboUrl && (
            <Section style={qrBox}>
              <Text style={qrTitle}>Escanea para ver tu recibo</Text>
              <Link href={reciboUrl}>
                <Img src={qrCodeUrl} alt="QR del recibo" width="180" height="180" style={qrImg} />
              </Link>
              <Text style={qrHint}>O usa el botón de abajo</Text>
              <Button href={reciboUrl} style={button}>Descargar Recibo PDF</Button>
            </Section>
          )}

          <Section style={card}>
            <Heading as="h2" style={cardTitle}>Información del Torneo</Heading>
            <Text style={row}><strong>Torneo:</strong> {torneoNombre}</Text>
            <Text style={row}><strong>Fechas:</strong> {torneoFechas}</Text>
            <Text style={row}><strong>Sede:</strong> {torneoSede}</Text>
          </Section>

          <Section style={card}>
            <Heading as="h2" style={cardTitle}>Información del Equipo</Heading>
            <Text style={row}><strong>Equipo:</strong> {equipoNombre}</Text>
            <Text style={row}><strong>Capitán:</strong> {capitan}</Text>
            <Text style={row}><strong>Contacto:</strong> {contacto}</Text>
            <Text style={row}><strong>ID:</strong> <code style={code}>{inscripcionId}</code></Text>
          </Section>

          <Section style={card}>
            <Heading as="h2" style={cardTitle}>Detalle de Pago</Heading>
            <table style={table}>
              <tbody>
                <tr>
                  <td style={td}>Inscripción al Torneo</td>
                  <td style={tdRight}>{formatMXN(inscripcionCents)}</td>
                </tr>
                {pollas.map((p, i) => (
                  <tr key={i}>
                    <td style={td}>{p.nombre}</td>
                    <td style={tdRight}>{formatMXN(p.aporte)}</td>
                  </tr>
                ))}
                <tr>
                  <td style={tdTotal}>Total Pagado</td>
                  <td style={tdTotalRight}>{formatMXN(totalCents)}</td>
                </tr>
              </tbody>
            </table>
            {metodoPago && <Text style={row}><strong>Método de Pago:</strong> {metodoPago}</Text>}
            {referencia && <Text style={row}><strong>Referencia:</strong> {referencia}</Text>}
            {fecha && <Text style={row}><strong>Fecha:</strong> {fecha}</Text>}
          </Section>

          <Section style={notice}>
            <Text style={noticeText}>
              <strong>Importante:</strong> Guarda este recibo y presenta tu ID de inscripción el día del torneo.
            </Text>
          </Section>

          <Hr style={hr} />
          <Text style={footer}>Nos vemos en el torneo.</Text>
          <Text style={footerSmall}>{SITE_NAME} © {new Date().getFullYear()}</Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: InscripcionConfirmacionEmail,
  subject: (data: Record<string, any>) =>
    `Recibo de Inscripción — ${data?.torneoNombre || 'Torneo'}`,
  displayName: 'Confirmación de inscripción',
  previewData: {
    equipoNombre: 'Los Tiburones',
    torneoNombre: 'Torneo Masters del Golfo 2026',
    torneoFechas: '14-16 marzo 2026',
    torneoSede: 'Veracruz',
    capitan: 'Juan Pérez',
    contacto: '5551234567',
    inscripcionId: 'abc-123-def',
    totalCents: 1500000,
    inscripcionCents: 1000000,
    pollas: [{ nombre: 'Polla Marlin', aporte: 500000 }],
    metodoPago: 'Stripe',
    referencia: 'ch_xxx',
    fecha: '5 de mayo de 2026',
    reciboUrl: 'https://example.com/recibo.pdf',
    qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=https://example.com',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 }
const container = { maxWidth: '600px', margin: '0 auto', padding: '0' }
const header = { backgroundColor: MIDNIGHT, padding: '32px 24px', textAlign: 'center' as const, borderRadius: '8px 8px 0 0' }
const h1 = { color: CREAM, margin: 0, fontSize: '26px', fontWeight: 'bold' as const }
const headerSubtitle = { color: '#ffffff', margin: '8px 0 0', fontSize: '14px', opacity: 0.85 }
const content = { padding: '24px' }
const greeting = { fontSize: '16px', color: MIDNIGHT, margin: '0 0 20px' }
const qrBox = { textAlign: 'center' as const, backgroundColor: '#fafafa', padding: '24px', borderRadius: '8px', margin: '16px 0' }
const qrTitle = { color: MIDNIGHT, fontWeight: 'bold' as const, fontSize: '15px', margin: '0 0 12px' }
const qrImg = { border: `3px solid ${MIDNIGHT}`, borderRadius: '8px', padding: '6px', backgroundColor: '#ffffff' }
const qrHint = { fontSize: '12px', color: '#6b7280', margin: '12px 0 16px' }
const button = { backgroundColor: MIDNIGHT, color: CREAM, padding: '12px 24px', borderRadius: '6px', textDecoration: 'none', fontWeight: 'bold' as const, fontSize: '14px', display: 'inline-block' }
const card = { backgroundColor: '#ffffff', padding: '16px 20px', borderRadius: '6px', borderLeft: `4px solid ${MIDNIGHT}`, margin: '16px 0', border: '1px solid #e5e7eb' }
const cardTitle = { color: MIDNIGHT, fontSize: '17px', margin: '0 0 12px', fontWeight: 'bold' as const }
const row = { fontSize: '14px', color: '#374151', margin: '4px 0', lineHeight: 1.5 }
const code = { backgroundColor: '#f3f4f6', padding: '2px 6px', borderRadius: '4px', fontSize: '12px', fontFamily: 'monospace' }
const table = { width: '100%', borderCollapse: 'collapse' as const, margin: '8px 0' }
const td = { padding: '8px 4px', borderBottom: '1px solid #e5e7eb', fontSize: '14px', color: '#374151' }
const tdRight = { ...td, textAlign: 'right' as const }
const tdTotal = { padding: '12px 4px', borderTop: `2px solid ${MIDNIGHT}`, fontWeight: 'bold' as const, fontSize: '15px', color: MIDNIGHT }
const tdTotalRight = { ...tdTotal, textAlign: 'right' as const }
const notice = { backgroundColor: '#fef9e7', padding: '12px 16px', borderRadius: '6px', borderLeft: `4px solid ${CREAM}`, margin: '16px 0' }
const noticeText = { fontSize: '13px', color: MIDNIGHT, margin: 0, lineHeight: 1.5 }
const hr = { borderColor: '#e5e7eb', margin: '24px 0 16px' }
const footer = { fontSize: '14px', color: MIDNIGHT, margin: '0 0 4px', textAlign: 'center' as const }
const footerSmall = { fontSize: '12px', color: '#9ca3af', margin: 0, textAlign: 'center' as const }
