## Objetivo
En el módulo de Jueceo (`/jueceo`), agrupar las capturas por participante dentro de las pestañas **Pendientes** y **Aprobadas** para que el juez pueda revisar rápido cuántas capturas lleva cada persona y abrirlas una por una. La pestaña **Rechazadas** se queda como tabla plana (no aporta agrupar pescadores que ya no compiten).

## Cambios en `src/pages/Jueceo.tsx`

### 1. Nueva función `renderCapturasAgrupadas`
Agrupa las capturas por `participante_id` y las renderiza como acordeones colapsables (usando `@/components/ui/accordion`, ya disponible en el proyecto).

Cada grupo muestra en el header:
- Nombre del participante (o "Sin participante asignado" si `participante_id` es null)
- Nombre del equipo entre paréntesis
- Badges de conteo: total de capturas y suma de puntos del grupo

Al expandir, muestra una mini-tabla con las columnas: Especie · Tipo · Fecha · Puntos · chevron, cada fila clickeable para abrir el modal de detalle ya existente (mismo `handleRowClick`).

### 2. Orden de los grupos
- **Pendientes**: ordenados por número de capturas pendientes (más capturas primero) para priorizar revisiones masivas.
- **Aprobadas**: ordenados por puntos totales descendente, para ver primero a los que más están sumando.

### 3. Por defecto, todos los grupos colapsados
Usando `Accordion type="multiple"` para permitir expandir varios participantes a la vez sin cerrar los anteriores.

### 4. Pestañas afectadas
- `pendientes` → usa `renderCapturasAgrupadas`
- `aprobadas` → usa `renderCapturasAgrupadas`
- `rechazadas` → mantiene `renderCapturaTable` actual (sin cambios)

### 5. Estados vacíos
Mismo patrón que hoy: card centrada con icono y título cuando no hay capturas.

## Lo que NO cambia
- Modal de detalle (`CapturaReview` y la vista de aprobadas/rechazadas).
- Lógica de fetch, filtros por torneo, RLS ni permisos.
- Pestaña Rechazadas.
- Cards de resumen superior (Pendientes / Aprobadas / Rechazadas).
