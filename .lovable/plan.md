

## Plan: Gestión de participantes recurrentes y recuperación de contraseña

### Contexto
Solo hay un torneo abierto a la vez, así que la selección automática del torneo activo es correcta. El problema real es:
1. El botón hero muestra "Ver Mi Equipo" si ya tiene CUALQUIER inscripción pagada (de cualquier torneo), ocultando "Inscribir Equipo" para el torneo actual
2. No existe recuperación de contraseña
3. No hay visibilidad de historial de participación

### Cambios necesarios

**1. Corregir lógica del botón hero en `Index.tsx`**
- Cambiar `hasTeam` para que solo sea `true` si el usuario tiene inscripción pagada **en el torneo activo actual**
- Si tiene inscripciones en torneos anteriores pero NO en el actual, mostrar "Inscribir Equipo"
- Si tiene inscripción pagada en el torneo actual, mostrar "Ver Mi Equipo"

**2. Agregar recuperación de contraseña**
- En `Auth.tsx`: agregar enlace "¿Olvidaste tu contraseña?" que llame a `supabase.auth.resetPasswordForEmail()` con `redirectTo` a `/reset-password`
- Crear nueva página `/reset-password` que permita al usuario establecer nueva contraseña usando `supabase.auth.updateUser({ password })`
- Agregar ruta en `App.tsx`

**3. Panel de historial de participación (Admin)**
- En `Admin.tsx`: agregar pestaña/sección "Participantes" que muestre:
  - Lista de todos los usuarios registrados con sus inscripciones históricas
  - Frecuencia de participación (número de torneos)
  - Último torneo en que participaron
  - Filtro: "No inscritos en torneo actual" (para campañas de marketing/invitaciones)
- Consulta: cruzar `profiles` → `participantes` → `inscripciones` → `torneos` para construir el historial

### Archivos a modificar
- `src/pages/Index.tsx` — lógica de `hasTeam` per-torneo-activo
- `src/pages/Auth.tsx` — enlace y flujo de "Olvidé mi contraseña"
- `src/pages/ResetPassword.tsx` — nueva página para establecer nueva contraseña
- `src/App.tsx` — agregar ruta `/reset-password`
- `src/pages/Admin.tsx` — panel de historial de participantes

### Notas
- No se requieren cambios en la base de datos; las tablas `profiles`, `participantes`, `inscripciones` y `torneos` ya tienen toda la información necesaria para construir el historial
- La recuperación de contraseña usa la funcionalidad nativa de autenticación, no requiere configuración adicional

