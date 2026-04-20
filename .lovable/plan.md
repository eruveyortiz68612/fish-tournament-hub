

## Plan: Fix crítico de RLS en inscripción + reintentar con Alvaro

### Diagnóstico confirmado

En `src/pages/Inscripcion.tsx` (líneas 377-456) la inscripción se crea **antes** que los participantes. La política RLS de `inscripciones` exige que ya exista un participante con `user_id = auth.uid()` en el equipo, por lo que **todo nuevo usuario recibe el error que vio Alvaro**:

> `new row violates row-level security policy for table "inscripciones"`

Este bug afecta a **100% de las inscripciones nuevas** desde que se cambió el orden. Los usuarios que ya tenían equipo de torneos previos no se ven afectados.

### Solución

Reordenar el flujo en `handleMetodoPagoSubmit` para que la secuencia sea:

```text
1. Subir archivos (permiso, comprobante)
2. Crear/reutilizar equipo
3. Crear PARTICIPANTES (con user_id en el capitán/responsable)
4. Crear INSCRIPCIÓN (RLS ya pasa porque user_id es team_member)
5. Crear inscripcion_pollas
6. Procesar pago (Stripe redirect o terminar para transferencia)
```

Cambio quirúrgico: mover el bloque de creación de participantes (líneas 394-456) para que se ejecute **antes** del INSERT de `inscripciones` (líneas 378-392). El comentario "ANTES de participantes para evitar huérfanos" estaba mal razonado porque RLS bloquea el flujo completo.

### Manejo del riesgo de "huérfanos" (la razón original del orden actual)

Si la inscripción falla después de crear participantes, quedarán participantes sin inscripción. Mitigación:

- El bloque ya tiene **idempotencia**: línea 395-401 verifica si ya hay participantes para el equipo antes de re-insertar (evita duplicados en reintento).
- Si falla el INSERT de inscripción, el usuario ve error y al reintentar se reutiliza el equipo + participantes existentes, y solo se reintenta la inscripción.
- No hay impacto financiero: sin inscripción no hay pago.

### Archivos a modificar

- `src/pages/Inscripcion.tsx` — reordenar secuencia en `handleMetodoPagoSubmit` (un solo bloque movido, sin cambios de lógica).

### Validación post-fix

1. Subir cambio.
2. Pedir a Alvaro que reintente desde "Inscripción": llenar equipo → participantes → pollas → método pago → subir comprobante → "Enviar Inscripción".
3. Verificar en `Admin → Finanzas → Inscripciones Pendientes` que aparezca su inscripción con estado `EN_REVISION`.
4. Validar el comprobante normal.

### Lo que NO se toca

- Políticas RLS (están correctas; el bug era el orden de inserts).
- Edge functions, Stripe, SPEI, captura, leaderboard.
- Plan Junior multi-hijos (sigue guardado en memoria).
- Otros flujos.

### Comunicación a Alvaro

Una vez aplicado: "Ya corregimos un bug que impedía completar la inscripción. Por favor entra de nuevo, repite el proceso, sube tu comprobante y presiona Enviar Inscripción. Esta vez funcionará."

