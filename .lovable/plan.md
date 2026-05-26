## Quitar terminología "Equipo" en modalidad Sábalo

En Sábalo la pesca es individual. El formulario ya pide "Nombre del Pescador" (no "Nombre del Equipo"), pero la pantalla de **Resumen de Inscripción** todavía muestra "Datos del Equipo" y la etiqueta "Capitán". Hay que ajustar esa pantalla para usar la terminología de pescador cuando la modalidad es Sábalo.

### Cambios

**1. `src/components/inscripcion/ResumenInscripcion.tsx`**
- Añadir prop opcional `modalidadTorneo?: 'MARLIN' | 'JUNIOR' | 'SABALO'`.
- Cuando `modalidadTorneo === 'SABALO'`:
  - Título de la sección: `"Datos del Pescador"` en lugar de `"Datos del Equipo"`.
  - Ocultar la línea de "Capitán" (en Sábalo no aplica; el pescador es el mismo nombre).
  - Mantener Nombre, Contacto, Permiso y Vigencia.

**2. `src/pages/Inscripcion.tsx`**
- Pasar `modalidadTorneo={(torneoActivo as any)?.modalidad}` al `<ResumenInscripcion />` en la rama no-Junior.

### Lo que NO cambia
- El formulario `EquipoForm` ya muestra "Datos del Pescador" / "Nombre del Pescador" para Sábalo — no se toca.
- El stepper ya muestra "Pescador" para Sábalo — no se toca.
- La tabla `equipos` en backend se mantiene igual; internamente seguimos guardando el registro como un "equipo" de una sola persona (el nombre se prefija con `"Sábalo - "`). Esto es solo un cambio de UI/copy, no de modelo de datos.
