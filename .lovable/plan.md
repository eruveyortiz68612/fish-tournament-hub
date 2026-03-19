

## Plan: Ocultar inscripción en torneos con fechas vencidas

### Problema
El torneo "TORNEO JR" tiene fechas 15/3 - 18/3/2026, pero hoy es 19/3. Sigue apareciendo como activo con botón "Inscribirse" porque:
1. El campo `fechas` es texto libre (no se puede filtrar por fecha)
2. No hay campo `cierre_inscripciones` configurado para este torneo
3. No existe un campo de fecha de fin real en la tabla `torneos`

### Cambios necesarios

**1. Agregar columna `fecha_fin` a la tabla `torneos`** (migración SQL)
- Tipo `date`, nullable (para no romper torneos existentes)
- Permite filtrar automáticamente torneos cuya fecha ya pasó

**2. Actualizar `Index.tsx`**
- Filtrar torneos: no mostrar los que tengan `fecha_fin < hoy` o `cierre_inscripciones < ahora`
- Alternativamente, mostrar el torneo pero sin botón "Inscribirse" (solo "Ver Resultados") si las inscripciones están cerradas o la fecha ya pasó

**3. Actualizar `Inscripcion.tsx` (fetchTorneoActivo)**
- Además de `cierre_inscripciones`, verificar `fecha_fin` para rechazar inscripciones a torneos vencidos

**4. Actualizar `Admin.tsx`**
- Agregar campo para capturar `fecha_fin` al crear/editar torneo

### Archivos a modificar
- Migración SQL: agregar columna `fecha_fin` a `torneos`
- `src/pages/Index.tsx`: lógica de visibilidad del botón Inscribirse
- `src/pages/Inscripcion.tsx`: validación de fecha fin
- `src/pages/Admin.tsx`: campo de fecha fin en formulario de torneo

