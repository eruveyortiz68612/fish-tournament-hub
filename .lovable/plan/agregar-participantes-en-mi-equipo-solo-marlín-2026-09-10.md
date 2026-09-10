# Agregar participantes en Mi Equipo (solo Marlín)

Hoy en Mi Equipo solo se puede editar o quitar participantes. En el torneo de Marlín no existe un botón para sumar a alguien nuevo (el botón actual solo aparece en Junior, y ahí sí cobra). Se agrega esa opción únicamente para Marlín; Sábalo no cambia porque su inscripción es individual, no por equipo.

## Cómo funcionará

- Aparece un botón "Agregar participante" en la tarjeta de Participantes de Mi Equipo, solo en torneos de Marlín.
- Solo se ve mientras el torneo no haya comenzado (misma condición que ya usan los botones de editar y quitar: inscripción vigente, torneo no iniciado, no finalizado, con conexión).
- Sin costo: la inscripción del equipo ya cubre a la tripulación; solo se captura la información de la persona.
- Máximo 6 participantes por equipo. Al llegar a 6 el botón se desactiva con un aviso.
- Formulario corto: nombre completo (obligatorio), rol en el equipo, teléfono y correo (opcionales), y casilla de aceptación del reglamento.
- Al guardar, la persona aparece de inmediato en la lista y puede editarse o quitarse como las demás.
- Junior y Sábalo quedan exactamente como están.

## Detalles técnicos

- Nuevo componente `src/components/equipo/AgregarParticipanteSimpleDialog.tsx`: inserta en `participantes` con `equipo_id`, `nombre`, `rol_en_equipo`, `telefono`, `email`, `acepta_reglamento`, `es_responsable=false`, `estado_pago='PAGADO'`, `inscripcion_id` de la inscripción vigente. Sin creación de inscripción extra ni checkout.
- `src/pages/MiEquipo.tsx`: en el encabezado de la tarjeta de Participantes, ramificar por modalidad — `JUNIOR` mantiene `AgregarParticipanteModal`; `MARLIN` usa el nuevo diálogo, condicionado a `puedeEditar` y `participantes.length < 6`; `SABALO` sin botón. Refrescar con `fetchMiEquipo` al terminar.
- Verificar que la política de inserción en `participantes` permita al integrante del equipo insertar bajo `equipo_editable(equipo_id)`; si no existe una regla de inserción equivalente, agregarla en una migración junto con este cambio.
