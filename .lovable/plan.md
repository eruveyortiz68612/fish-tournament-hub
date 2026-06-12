# Editar torneo en curso (fechas, cierre y sede)

## Contexto

Toda la lógica derivada del torneo (cuenta regresiva de báscula día 1/día 2, premio primer sábalo, ventana de pollas, cierre de capturas, anuncios programados) ya lee dinámicamente de los campos del torneo activo:

- `fecha_inicio` / `fecha_fin` → `CierreBasculaCountdown`, `PrimerSabaloPanel`, premios, leaderboard.
- `cierre_inscripciones` → bloqueo de inscripciones y pollas.
- `cerrado_capturas` → ya editable desde Admin.

**Lo único que falta es una UI para editar esos campos en un torneo ya creado.** No se requiere recalcular nada manualmente: al actualizar las fechas en `public.torneos`, todos los componentes que las consumen se ajustan automáticamente en el siguiente render/refresh.

## Alcance

Agregar un botón **"Editar torneo"** en cada fila de la tabla de torneos en `/admin` que abra un diálogo para modificar:

| Campo | Tipo | Notas |
|---|---|---|
| `nombre` | texto | |
| `sede` | texto | |
| `fecha_inicio` | fecha (día/mes/año) | Día 1 del torneo |
| `fecha_fin` | fecha (día/mes/año) | Día 2 del torneo |
| `fechas` | texto auto | Se reconstruye como `DD/MM/AAAA - DD/MM/AAAA` |
| `cierre_inscripciones` | fecha + hora | Opcional |
| `descripcion` | textarea | |

## Validaciones

- `fecha_fin >= fecha_inicio`.
- Si el torneo tiene `finalizado = true`, mostrar advertencia y requerir confirmación adicional (no es el caso habitual, pero evita corrupciones de históricos).
- Si se mueven fechas hacia atrás y ya hay capturas con `fecha_captura` fuera del nuevo rango, mostrar warning con conteo (no bloquea — el staff decide).
- Registrar el cambio en `audit_log` con acción `EDITAR_TORNEO` y diff de campos modificados.

## Impacto automático (sin código adicional)

Al guardar las nuevas fechas, **se ajustan solos**:

- Cuenta regresiva de cierre de báscula día 1 y día 2 (`CierreBasculaCountdown`).
- Panel de Primer Sábalo Día 1 / Día 2 (`PrimerSabaloPanel`).
- Ventana válida para registrar capturas.
- Banner del leaderboard y estado "en curso / finalizado".
- Lógica de pollas que depende del cierre de inscripciones.

## Lo que NO toca

- Premios configurados (`premios_config`): los montos y reglas no cambian, solo la fecha en que se activan.
- Inscripciones y pagos existentes: intactos.
- Capturas ya publicadas: intactas (solo se advierte si quedan fuera del nuevo rango).

## Implementación técnica

1. Nuevo componente `src/components/admin/EditarTorneoDialog.tsx` (replica el formulario de creación de torneo pero precarga valores).
2. En `src/pages/Admin.tsx`: botón ✏️ en cada fila de la tabla de torneos que abre el diálogo.
3. Update SQL contra `public.torneos` con los campos editables + insert en `audit_log`.
4. `toast.success` y refresh de la lista.

## Pregunta

¿Procedo con la implementación?
