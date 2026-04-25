## Objetivo
En el diálogo de **Aprobar Captura** (pestaña "Pendientes" / "Rechazadas" de Jueceo), agregar una caja de texto para que el juez pueda dejar un comentario explicando ajustes al puntaje, peso o longitud — útil cuando lo reportado por el participante no coincide con lo observado en el video.

## Cambios

### 1. Base de datos (migración)
Agregar columna `comentario_juez` (text, nullable) a la tabla `capturas`:

```sql
ALTER TABLE public.capturas 
  ADD COLUMN comentario_juez text;
```

> No se reutiliza `motivo_rechazo` porque semánticamente es distinto (uno aplica a aprobaciones, el otro a rechazos) y conviene poder mostrarlos en momentos diferentes.

### 2. `src/components/jueceo/CapturaReview.tsx`
- Añadir `comentario_juez` al schema Zod (opcional, máx 500 caracteres) y a `defaultValues` / `form.reset`.
- En la rama `action === "PUBLICADO"` del Dialog, agregar un nuevo `FormField` con `Textarea`:
  - Label: **"Comentario del juez (opcional)"**
  - Placeholder: *"Si ajustaste peso, longitud o puntos respecto a lo reportado, explica brevemente el motivo (ej. 'Peso confirmado por video: 320 lb en lugar de 350')"*
  - 3 filas, máx 500 caracteres
- En `onSubmit`, incluir `comentario_juez` en `updateData` cuando el estado sea `PUBLICADO` y haya texto.
- Cuando se notifica al equipo en `notificaciones` por captura validada, si hay comentario del juez añadirlo al final del mensaje (ej. *"Nota del juez: ..."*).

### 3. Visibilidad del comentario en consultas posteriores
- En la pestaña **"Aprobadas"** (donde el juez ve capturas ya publicadas), si la captura tiene `comentario_juez`, mostrarlo en el detalle como un bloque informativo.
- Verificar `src/pages/Jueceo.tsx` para incluir el campo en los `select` de capturas si se usa una proyección explícita (si es `select("*")` no requiere cambio).

### 4. Tipos
`src/integrations/supabase/types.ts` se regenera automáticamente tras la migración — no se edita manualmente.

## Fuera de alcance
- No se cambia el flujo de rechazo (sigue usando `motivo_rechazo` obligatorio).
- No se notifica por WhatsApp/email el comentario, solo va en la notificación in-app.
- No se hace editable después de aprobar (el juez puede re-revisar la captura desde "Aprobadas" si fuese necesario en otra iteración).
