## Objetivo

Agregar la aceptación obligatoria del reglamento al flujo de inscripción **Sábalo**, ya que actualmente se omite (se guardaba `acepta_reglamento: true` sin confirmación del pescador).

## Cambios

### `src/components/inscripcion/EquipoForm.tsx`

Cuando `modalidadTorneo === 'SABALO'`:

- Agregar estado local `aceptaReglamento: boolean` (default `false`).
- Renderizar, antes del botón "Continuar", un `Checkbox` con label:
  > "Acepto el [reglamento del torneo](/reglamento)" (link abre en nueva pestaña).
- Validar en submit: si no está marcado, `toast.error("Debes aceptar el reglamento del torneo")` y no avanzar.
- Solo se muestra para Sábalo. Marlín y Júnior no se tocan (Marlín ya lo pide por participante; Júnior queda igual).

### Sin otros cambios

- `Inscripcion.tsx`: no requiere cambios; sigue guardando `acepta_reglamento: true` (ahora sí confirmado por el usuario en el paso anterior).
- Sin cambios de DB ni de otras vistas.
