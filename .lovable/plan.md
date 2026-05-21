
## Objetivo

Que el Excel exportado en `/equipos` incluya dos datos por equipo:
- **Nombre de la embarcación** → captura manual en el formulario del equipo.
- **Número del permiso de pesca** → extraído automáticamente del PDF del permiso CONAPESCA al subirlo (con opción a editar).

## Cambios

### 1. Base de datos (migración)

Agregar a `public.equipos`:
- `embarcacion` text (nullable) — nombre de la embarcación.
- `permiso_num_extraido` text (nullable) — valor leído del PDF (auditoría / mostrar al usuario).
- `permiso_extraccion_status` text (nullable) — `ok` | `manual` | `fallo` | `pendiente`.

Se conserva `permiso_num` como fuente de verdad (puede ser auto-rellenado o editado por el usuario).

### 2. Edge Function `extraer-permiso-pesca`

Nueva función serverless:
- Input: `{ equipo_id, permiso_foto_url }`.
- Descarga el PDF desde Storage (`permisos` bucket) usando service role.
- Extrae texto con `unpdf` (Deno-friendly, sin OCR — los permisos CONAPESCA son PDFs con texto seleccionable).
- Aplica regex para CONAPESCA, p.ej.:
  - `/PERMISO\s*N[ºo°.]?\s*[:\-]?\s*([A-Z0-9\-\/]+)/i`
  - fallback: `/DGOPA[\s\-\/.]?\d+[\-\/.]?\d+[\-\/.]?\d+/i`
- Guarda en `equipos`: `permiso_num_extraido` + `permiso_extraccion_status`.
- Si `permiso_num` está vacío, lo rellena. Si difiere, no sobreescribe — solo lo deja en `permiso_num_extraido` para que el usuario decida.
- Si el PDF no tiene texto (escaneado), devuelve `fallo` y el usuario captura manual.
- `verify_jwt = true` (es operación autenticada del flujo de inscripción).

### 3. UI — `src/components/inscripcion/EquipoForm.tsx`

- Nuevo input requerido: **"Nombre de la embarcación"** → `embarcacion`.
- Después de subir el PDF del permiso, invocar la edge function.
- Mostrar resultado:
  - `ok`: precarga `permiso_num` con el valor extraído + chip "Detectado del PDF" + botón "Editar".
  - `fallo`: aviso "No pudimos leer el permiso, captúralo manualmente".
- El usuario siempre puede sobrescribir.

### 4. UI — edición de equipo existente (`Equipos.tsx`)

Si ya existe el modal/edición de equipo en `/equipos`, agregar el campo embarcación ahí también y permitir re-disparar la extracción si se reemplaza el PDF.

### 5. Exportación Excel — `src/pages/Equipos.tsx` (`handleExportExcel`)

Agregar columnas en la hoja **Equipos**, después de "Permiso #":
- `"Embarcación"` → `eq.embarcacion || ""`
- `"Permiso (extraído PDF)"` → `eq.permiso_num_extraido || ""` (opcional, ayuda a auditar discrepancias)

`Permiso #` ya está presente y sigue siendo el valor "oficial" del equipo.

## Detalles técnicos

```text
Flujo de subida del PDF:
  1. EquipoForm sube PDF a storage (bucket `permisos`)
  2. Llama supabase.functions.invoke('extraer-permiso-pesca', { equipo_id, permiso_foto_url })
  3. Edge function:
       a. Descarga PDF (service role)
       b. const { extractText } = await import('npm:unpdf')
       c. Aplica regex CONAPESCA
       d. UPDATE equipos SET permiso_num_extraido=..., permiso_extraccion_status=...
  4. UI muestra resultado y precarga input permiso_num
```

Librería: `unpdf` (~150KB, Deno compatible, sin dependencias nativas, devuelve texto plano sin OCR).

RLS: la función usa `SERVICE_ROLE_KEY` para escribir; no requiere cambios de policies.

Costo: ~0 (no usa IA, solo parsing local en la edge function).

## Fuera de alcance

- OCR para PDFs escaneados (los permisos CONAPESCA actuales son digitales). Si más adelante aparecen escaneados, se puede agregar Gemini Vision como fallback.
- Validar la vigencia leyendo la fecha del PDF — `permiso_vigencia` se mantiene manual.
