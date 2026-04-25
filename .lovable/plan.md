## Problema

En el módulo de **Jueceo** (`/jueceo`), la tabla y el modal de detalle solo muestran el **nombre del equipo** pero no el nombre del **participante** que reportó la captura. Esto es especialmente útil en torneos JUNIOR donde varios hijos pertenecen al mismo equipo familiar.

## Datos disponibles

La tabla `capturas` ya tiene la columna `participante_id` (uuid, nullable) que apunta a `participantes.id`. Solo hay que cargarla y mostrarla.

## Cambios

**Archivo único: `src/pages/Jueceo.tsx`**

### 1. Cargar participantes junto con equipos
En `fetchData` (línea 79), agregar una query a `participantes` (id, nombre) y guardarla en estado `participantes`.

```ts
const [capturasData, equiposData, participantesData] = await Promise.all([
  capturasQ,
  supabase.from("equipos").select("id, nombre"),
  supabase.from("participantes").select("id, nombre"),
]);
setParticipantes(participantesData.data || []);
```

Agregar helper `getParticipante(id)` similar a `getEquipo`.

### 2. Tabla — nueva columna "Participante"
En `renderCapturaTable` (líneas 133-180):
- Agregar `<TableHead className="hidden lg:table-cell">Participante</TableHead>` después de "Equipo".
- Agregar `<TableCell>` con el nombre del participante (o "—" si no hay `participante_id`).

### 3. Modal de detalle — agregar campo "Participante"
En el bloque de info del modal (líneas 333-342, grid de 2 columnas con Equipo y Torneo):
- Cambiar a grid de 3 columnas o agregar una fila con "Participante".
- Mostrar `getParticipante(selectedCaptura.participante_id)?.nombre || "—"`.

### 4. CapturaReview component
En `src/components/jueceo/CapturaReview.tsx` (líneas 234-243):
- Aceptar prop opcional `participante` y mostrarlo en el bloque de info del equipo.
- Pasar el participante desde `Jueceo.tsx` cuando se abre el modal de "pendientes".

## Fuera de alcance

- No se modifica la BD ni RLS (la columna `participante_id` ya existe y los jueces ya pueden leer `participantes` por su política).
- No se modifica la lógica de validación/aprobación/rechazo de capturas.
- Si una captura no tiene `participante_id` asignado (capturas viejas o de equipos MARLIN donde no se captura el dato), se muestra "—" sin romper nada.
