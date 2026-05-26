## Problema

Cuando se despublica una captura desde "Vista previa Leaderboard", queda en estado `PENDIENTE_PUBLICACION`. Como la pestaña "Aprobadas" del Jueceo agrupa `PUBLICADO` + `PENDIENTE_PUBLICACION`, la captura sigue apareciendo como aprobada y no se puede volver a juzgar (aprobar de nuevo o rechazar).

## Solución

Al despublicar, devolver la captura a la pestaña **Pendientes** para que el juez decida de nuevo si la aprueba o la rechaza.

### Cambios

1. **`src/components/jueceo/LeaderboardPreview.tsx` — función `despublicar`**
   - Cambiar `estado: "PENDIENTE_PUBLICACION"` → `estado: "REPORTADO"`.
   - Limpiar `puntos` (poner a `0`) y `comentario_juez` para que vuelva a pasar por el flujo de revisión limpio.
   - Eliminar entrada de `leaderboard_publicado` (ya se hace).
   - Mantener el `audit_log` con el motivo.
   - Mensaje toast: "Captura devuelta a Pendientes para nueva revisión".

2. **`src/pages/Jueceo.tsx` — filtros de pestañas (línea 111-113)**
   - "Pendientes" sigue mostrando `REPORTADO` (la captura despublicada caerá aquí automáticamente).
   - "Aprobadas" deja de mezclar estados: solo mostrará `PUBLICADO` y `PENDIENTE_PUBLICACION` propios de capturas manuales/aprobadas-en-cola. Sin cambio necesario, salvo confirmar que la despublicada ya no aparece.

### Resultado

- Despublicar → la captura aparece en **Pendientes** del Jueceo.
- El juez la reabre con el diálogo de revisión existente y decide: **Aprobar** (vuelve a `PENDIENTE_PUBLICACION` para republicar) o **Rechazar** (`RECHAZADO`).
- No se necesita migración de BD ni cambios al backend.