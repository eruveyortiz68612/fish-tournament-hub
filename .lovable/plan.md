

## Plan: Agregar QR y Recibo en "Mi Equipo"

### Problema
Cuando un pescador pierde su código QR de pago, no tiene forma de recuperarlo. Solo se muestra en la página de éxito post-pago (`InscripcionSuccess`).

### Cambios

**1. `src/pages/MiEquipo.tsx`**
- Agregar una nueva Card "Recibo de Inscripción" después de la sección de inscripción/torneo
- Mostrar el código QR usando `QRCodeSVG` (misma lógica que `InscripcionSuccess`): apunta a `generar-recibo-pdf?id={inscripcion.id}`
- Agregar botón "Descargar Recibo PDF" que invoque la edge function `generar-recibo-pdf` y abra el PDF en nueva pestaña
- Solo mostrar esta sección cuando `inscripcion.estado_pago === 'PAGADO'`

### Dependencias
- Ya existe `qrcode.react` en el proyecto (usado en `InscripcionSuccess`)
- Ya existe la edge function `generar-recibo-pdf` que genera el PDF

### Archivos a modificar
- `src/pages/MiEquipo.tsx` — agregar Card con QR + botón de descarga

