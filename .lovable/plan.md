# Agregar participantes en Mi Equipo

Hoy en Mi Equipo solo se puede editar o quitar participantes. En los torneos de Marlín y Sábalo no existe un botón para sumar a alguien nuevo (el botón actual solo aparece en Junior, y ahí sí cobra). Se agrega esa opción.

## Cómo funcionará

- Aparece un botón "Agregar participante" en la tarjeta de Participantes de Mi Equipo, para torneos de Marlín y Sábalo.
- Solo se ve mientras el torneo no haya comenzado (misma condición que ya usan los botones de editar y quitar: inscripción vigente, torneo no iniciado, no finalizado, con conexión).
- Sin costo: la inscripción del equipo ya cubre a la tripulación; solo se captura la información de la persona.
- Máximo 6 participantes por equipo. Al llegar a 6 el botón se desactiva con un aviso.
- Formulario corto: nombre completo (obligatorio), rol en el equipo, teléfono y correo (opcionales), y casilla de aceptación del reglamento.
- Al guardar, la persona aparece de inmediato en la lista y puede editarse o quitarse como las demás.
- En Junior no cambia nada: sigue el flujo actual con pago por participante.

## Detalles técnicos

- Nuevo componente `src/components/equipo/AgregarParticipanteSimpleDialog.tsx`: inserta en `participantes` con `equipo_id`, `nombre`, `rol_en_equipo`, `telefono`, `email`, `acepta_reglamento`, `es_responsable=false`, `estado_pago='PAGADO'`, `inscripcion_id` de la inscripción vigente. Sin creación de inscripción extra ni checkout.
- `src/pages/MiEquipo.tsx`: en el encabezado de la tarjeta de Participantes, ramificar por modalidad — Junior mantiene `AgregarParticipanteModal`; el resto usa el nuevo diálogo, condicionado a `puedeEditar` y `participantes.length < 6`. Refrescar con `fetchMiEquipo` al terminar.
- Verificar que la política de inserción en `participantes` permita al integrante del equipo insertar bajo `equipo_editable(equipo_id)`; si no existe una regla de inserción equivalente, agregarla en una migración junto con este cambio.
