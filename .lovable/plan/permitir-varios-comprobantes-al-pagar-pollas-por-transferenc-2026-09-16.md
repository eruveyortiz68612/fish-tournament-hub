# Permitir varios comprobantes al pagar pollas por transferencia

## Qué pasa hoy

En "Mejorar pollas" → Transferencia solo se puede elegir **un** archivo: al seleccionar otro reemplaza al anterior, y la pantalla de Finanzas muestra un único comprobante por polla. Si el equipo pagó en dos o tres depósitos, no hay forma de mandar todos.

## Qué haré

1. En la pantalla de subir comprobante de pollas: permitir elegir **varios archivos** (hasta 5), mostrarlos en lista con su nombre y un botón para quitar cada uno, y poder seguir agregando más antes de enviar. Se mantiene el límite de 10MB por archivo y los formatos actuales (imágenes y PDF).
2. Al enviar, se suben todos los archivos y quedan ligados a las pollas de esa solicitud.
3. En Finanzas, al revisar una polla pendiente, se verán **todos** los comprobantes enviados (navegables uno por uno dentro del mismo visor), no solo el primero.
4. Los comprobantes ya existentes (uno solo) se siguen viendo igual que ahora.

## Detalles técnicos

- `src/components/equipo/MejorarPollasModal.tsx`: `comprobanteFile: File | null` → `comprobanteFiles: File[]`; `handleFileChange` con `multiple` acumulando y validando tamaño/cantidad; `handleTransferenciaSubmit` sube cada archivo como `upgrade_${inscripcionId}_${Date.now()}_${i}.${ext}` al bucket `comprobantes`.
- `comprobante_url` en `inscripcion_pollas` guarda las rutas separadas por coma (sin cambios de esquema ni de migración).
- `src/components/finanzas/InscripcionesPendientes.tsx`: el visor (`SignedImage`, bucket `comprobantes`) hace `split(",")` sobre `comprobante_url` y agrega navegación "anterior/siguiente" con contador cuando hay más de uno. Las consultas y validaciones existentes (`.not("comprobante_url","is",null)`, `.is("comprobante_url",null)`) siguen funcionando sin cambios.
- Sin cambios en la lógica de aprobación, ingresos ni Stripe.
