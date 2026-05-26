## Quitar obligatoriedad del permiso de pesca en inscripción

### Cambios en `src/components/inscripcion/EquipoForm.tsx`

1. **Quitar validación de archivo en submit**: eliminar el bloque `if (!isJunior && !permisoFile)` que impide avanzar sin subir el permiso.

2. **Actualizar etiqueta visual del campo**: cambiar el label de `"Permiso de Pesca (PDF o imagen) *"` a `"Permiso de Pesca (PDF o imagen, opcional)"` para no-junior.

### No requiere cambios en backend
- La tabla `equipos` tiene `permiso_num` y `permiso_vigencia` como `NOT NULL`, pero el código en `Inscripcion.tsx` ya inserta valores por defecto (`'N/A'` y fecha actual) cuando no hay datos.
- El campo `permiso_foto_url` ya es nullable.

### Campos que se mantienen igual
- `embarcacion`: sigue siendo requerido
- `permisoVigencia`: sigue siendo requerido en el formulario
- `permisoNum`: sigue siendo opcional (se precarga del PDF o el usuario lo captura manualmente)
