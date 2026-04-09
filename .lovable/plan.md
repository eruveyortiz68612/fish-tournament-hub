

## Plan: Agregar impresión de comprobantes de inscripción (individual y masiva)

### Resumen
Agregar en la pestaña "Ingresos" del módulo de Finanzas la capacidad de descargar recibos PDF de inscripción de forma individual (por fila) y masiva (todos los de tipo inscripción visibles).

### Cambios

**1. `src/pages/Finanzas.tsx`**

- Agregar import de iconos `FileDown`, `Printer` de lucide-react
- Agregar estado para controlar descarga masiva (`downloadingRecibos`)
- En cada fila de ingreso tipo "inscripcion" con referencia UUID válida, agregar un botón de descarga individual del recibo PDF (usa la edge function `generar-recibo-pdf?id={referencia}`)
- En el header de la card "Historial de Ingresos", agregar un botón "Imprimir Recibos" que descarga todos los recibos de inscripción visibles de forma secuencial
- La descarga usa `fetch` + blob + anchor temporal (patrón ya usado en MiEquipo.tsx) para evitar bloqueos de popup en móvil
- Filtrar solo ingresos de tipo "inscripcion" con referencia UUID válida para la descarga masiva

### Flujo de descarga individual
- Click en botón de impresora → fetch al endpoint `generar-recibo-pdf?id={inscripcionId}` → convertir a blob → descargar como `recibo-{folio}.pdf`

### Flujo de descarga masiva
- Click en "Imprimir Recibos" → iterar sobre todos los ingresos tipo inscripción con referencia UUID → descargar cada PDF secuencialmente con breve delay → toast de progreso

