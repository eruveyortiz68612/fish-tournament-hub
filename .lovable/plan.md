## Objetivo
Mostrar la **hora** junto a la fecha de cada captura en las tres pestañas del módulo de Jueceo: Pendientes, Aprobadas y Rechazadas.

## Cambios

### `src/pages/Jueceo.tsx`
1. **Actualizar el helper de formato** (`formatFecha`, línea 119-121) para incluir hora en formato 24h:
   ```ts
   const formatFecha = (fecha: string) =>
     new Date(fecha).toLocaleString('es-ES', {
       day: '2-digit', month: '2-digit', year: 'numeric',
       hour: '2-digit', minute: '2-digit', hour12: false,
     });
   ```
   Resultado: `25/04/2026, 14:35`.

2. **Renombrar la columna** en las dos tablas para reflejar el contenido:
   - `renderCapturasAgrupadas` (línea 211): `<TableHead>Fecha</TableHead>` → `Fecha y hora`.
   - `renderCapturaTable` (línea 270): igual.

3. **Sin cambios en datos**: se usa `captura.created_at` (timestamp con hora) que ya está disponible en la consulta. No se requiere migración.

## Notas
- El detalle del modal (línea 549) ya muestra fecha completa con hora; no se toca.
- Cambio puramente de presentación, no afecta lógica ni RLS.
