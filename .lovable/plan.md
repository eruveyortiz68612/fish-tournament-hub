

## Plan: Aceptar HEIC con conversión automática a JPG (Opción A — menor riesgo)

### Por qué esta opción tiene menor probabilidad de error

- **Conversión client-side**: no toca edge functions, no afecta storage RLS, no requiere migraciones.
- **Librería madura y estable**: `heic2any` (~150KB, usada por miles de proyectos, sin dependencias nativas).
- **Fallback seguro**: si la conversión falla, mostramos error claro al usuario en lugar de subir un archivo corrupto.
- **No rompe el flujo actual**: los formatos JPG/PNG/WEBP/PDF siguen funcionando exactamente igual; solo agregamos una rama para HEIC/HEIF.
- **Aislado a un solo componente**: `MetodoPagoSelection.tsx`. Cero impacto en backend, BD o lógica de inscripción.

### Cambios concretos

**1. Instalar dependencia**
- `heic2any` (única librería nueva).

**2. Modificar `src/components/inscripcion/MetodoPagoSelection.tsx`**

En `handleFileChange`:

- Detectar HEIC/HEIF por:
  - MIME type: `image/heic`, `image/heif`
  - Extensión: `.heic`, `.heif` (porque algunos navegadores devuelven MIME vacío para HEIC)
- Si es HEIC/HEIF:
  - Mostrar toast informativo: "Convirtiendo imagen de iPhone…"
  - Llamar `heic2any({ blob: file, toType: "image/jpeg", quality: 0.85 })`
  - Crear nuevo `File` con el blob convertido y nombre `comprobante.jpg`
  - Validar tamaño post-conversión (sigue ≤10MB)
  - Setear como `comprobanteFile` y generar `previewUrl`
  - Toast éxito: "Imagen convertida correctamente"
- Si la conversión falla:
  - Toast error: "No pudimos convertir tu imagen HEIC. Por favor, conviértela a JPG desde tu iPhone (Ajustes → Cámara → Formatos → Más compatible) o usa otra foto."
- Agregar HEIC/HEIF a `validTypes` y al `accept` del input (`image/*,.heic,.heif,.pdf`)

**3. Estado de carga durante conversión**

- Nuevo estado `converting: boolean` para deshabilitar el input y mostrar spinner mientras `heic2any` procesa (puede tardar 1-3s en fotos grandes de iPhone).
- Si `converting === true`, también deshabilitar el botón "Enviar Inscripción".

### Lo que NO se va a tocar

- Edge functions (`enviar-confirmacion-inscripcion`, `create-checkout`, etc.).
- Storage bucket `comprobantes` ni sus RLS.
- Lógica de upload en `src/pages/Inscripcion.tsx` (recibe el `File` ya convertido y lo sube como JPG normal).
- Validación de tamaño/tipo en backend (sigue rechazando HEIC si llegara directo, lo cual es correcto).

### Riesgos residuales y mitigación

| Riesgo | Probabilidad | Mitigación |
|--------|--------------|------------|
| `heic2any` falla con HEIC corrupto | Baja | try/catch + mensaje claro pidiendo otra foto |
| Conversión lenta en móvil viejo | Media | Spinner + texto "Esto puede tardar unos segundos" |
| Bundle size +150KB | Baja | Aceptable; solo carga en página de inscripción |
| HEIC >10MB convertido sigue >10MB | Baja | Validar tamaño post-conversión |

### Resultado esperado

- Usuario de iPhone selecciona foto HEIC → ve "Convirtiendo…" 1-3s → preview se muestra normal → submit funciona igual que con JPG.
- Usuario sigue viendo el formato JPG/PNG/WEBP/PDF como antes (sin cambios).
- Caso María Paula: si su problema era HEIC, queda resuelto. Si era otro (tamaño, sesión), seguimos con plan secundario de logging.

