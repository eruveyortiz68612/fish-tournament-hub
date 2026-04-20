

# Entrega 1: JUNIOR multi-participante (cobro proporcional + comisiones Stripe)

## Alcance
Inscribir 1 responsable + N participantes en torneos JUNIOR, cobro proporcional con la **misma fórmula de comisión Stripe ya usada hoy**, ambos métodos de pago, agregar participantes después, captura/leaderboard individual. **MARLIN y SABALO no se tocan.** Fusión legacy queda para Entrega 2.

## Regla de cobro confirmada
- **Subtotal JUNIOR** = `torneo.costo_inscripcion × N participantes` (en centavos, MXN).
- **Sin pollas** en JUNIOR.
- **Stripe (tarjeta)**: aplicar la fórmula actual de `MetodoPagoSelection.tsx`:
  ```
  totalConComision = Math.ceil((subtotal + 348) / 0.95824)
  comision = totalConComision − subtotal
  ```
  El cliente paga `totalConComision`. `inscripciones.total = totalConComision`. Stripe recibe 1 line item con `price_data` = `totalConComision / N` y `quantity = N` (o un único line item por monto total — se decide igual que hoy en `create-checkout`).
- **Transferencia**: el monto a transferir es el **subtotal sin comisión** (igual que hoy). `inscripciones.total = subtotal`.
- Idéntico tratamiento al agregar 1 participante extra después: subtotal = `costo × 1`, más comisión si paga con Stripe.

## Cambios

### 1. Migración BD (aditiva)
```sql
ALTER TABLE participantes
  ADD COLUMN es_responsable boolean DEFAULT false,
  ADD COLUMN fecha_nacimiento date,
  ADD COLUMN estado_pago text DEFAULT 'PAGADO',
  ADD COLUMN inscripcion_id uuid,
  ADD COLUMN agregado_post_inscripcion boolean DEFAULT false;

ALTER TABLE capturas ADD COLUMN participante_id uuid;
CREATE INDEX idx_capturas_participante ON capturas(participante_id);
CREATE INDEX idx_participantes_inscripcion ON participantes(inscripcion_id);
```
Datos viejos: defaults conservan comportamiento actual.

### 2. Trigger sync pago → participantes
Al pasar `inscripciones.estado_pago` a `'PAGADO'`, marcar todos los `participantes` con ese `inscripcion_id` como `'PAGADO'`. Cubre Stripe webhook y validación manual de transferencia por Finanzas.

### 3. Inscripción JUNIOR (`Inscripcion.tsx` + nuevo `ParticipantesJuniorForm.tsx`)
- Detectar `torneo.modalidad === 'JUNIOR'` → flujo nuevo. Otras modalidades intactas.
- Paso 1: datos del responsable (`es_responsable=true`, `user_id=auth.uid()`).
- Paso 2: lista dinámica de participantes (mín 1, sin tope) + modalidad única (MURO/LANCHA).
- **Sin paso de pollas.**
- Paso 3 — Resumen con desglose claro:
  - "Inscripción × N participantes: $X"
  - "Comisión por procesamiento (solo si tarjeta): $Y"
  - "Total a pagar: $Z"
  - El total se recalcula al cambiar de método en el siguiente paso.
- Paso 4: `MetodoPagoSelection` reusado tal cual. La fórmula de comisión ya está implementada ahí (línea `Math.ceil((total + 348) / 0.95824)`); solo se le pasa el subtotal `costo × N`.
- Inserción atómica:
  - 1 equipo + 1 responsable + N participantes (`inscripcion_id` vinculado).
  - `inscripciones.total` = `totalConComision` (Stripe) o `subtotal` (transferencia), igual que hoy.
  - Stripe checkout: `quantity = N` con `unit_amount = totalConComision / N` redondeado, o 1 line item con monto total — replicar exactamente el patrón actual para que el webhook concilie.

### 4. Agregar participante después (en `MiEquipo.tsx`)
- Botón visible si: usuario es responsable + torneo JUNIOR + `fecha_inicio > now()` y `cerrado_capturas=false`.
- Modal con datos del participante + `MetodoPagoSelection` reusado.
- Subtotal = `costo_inscripcion × 1`. Comisión Stripe se calcula con la misma fórmula.
- Crea `participantes` (`PENDIENTE`, `agregado_post_inscripcion=true`) + nueva `inscripciones` extra.
- Al confirmarse el pago (Stripe webhook o Finanzas valida transferencia), trigger lo activa.
- Mientras esté `PENDIENTE` no aparece en captura ni leaderboard. Badge "Pago pendiente".

### 5. Captura (`RegistrarCaptura.tsx`)
- Cargar participantes del equipo con `estado_pago='PAGADO'` y `es_responsable=false`.
- >1 participante → `Select` obligatorio "¿Quién pescó?".
- 1 participante → asignación automática.
- Guardar `participante_id` (online + IndexedDB offline; versionar schema local).

### 6. Leaderboard (`Leaderboard.tsx`)
- Modalidad JUNIOR → agrupar por `participante_id`. Nombre del participante + equipo familiar como subtítulo.
- Capturas sin `participante_id` → fallback por equipo.

### 7. Mi Equipo (`MiEquipo.tsx`)
- JUNIOR: lista de participantes con sus capturas/puntos individuales y badge `PAGADO`/`PENDIENTE`/`EN_REVISION`.
- Botón "Agregar participante" + contador "X activos / Y pendientes".

### 8. Webhook Stripe y Finanzas
- Sin cambios de lógica: el trigger de BD propaga el pago a participantes automáticamente. `InscripcionesPendientes.tsx` valida transferencias igual que hoy.

## Lo que NO se toca
MARLIN, SABALO, Pollas (siguen para MARLIN), edge functions de PDF, `MetodoPagoSelection.tsx` (se reutiliza intacto, solo se le pasa el subtotal correcto), RLS principal, ingresos/conciliación, datos históricos.

## Diagrama
```text
INSCRIPCIÓN JUNIOR
[Responsable] → [N Participantes + Modalidad]
        ↓
[Resumen: subtotal = costo × N + (comisión si tarjeta)]
        ↓
[Stripe (cobra total con comisión) | Transferencia (cobra subtotal)]
        ↓
1 equipo + 1 responsable + N participantes + 1 inscripción
   - Stripe pagado → trigger → todos PAGADO
   - Transferencia → EN_REVISION → Finanzas valida → trigger → todos PAGADO

AGREGAR DESPUÉS (torneo no iniciado)
MiEquipo → [+ Participante] → [Stripe (costo×1+comisión) | Transferencia (costo×1)]
        → trigger → PAGADO

CAPTURA
Selector "¿Quién pescó?" (solo PAGADO) → guarda participante_id

LEADERBOARD JUNIOR
Rankea por participante individual
```

## Orden de implementación
1. Migración BD + trigger de sync de pagos.
2. `ParticipantesJuniorForm.tsx` + integración en `Inscripcion.tsx` (cobro proporcional con comisión Stripe usando la misma fórmula actual).
3. Selector de participante en `RegistrarCaptura.tsx` (online + offline).
4. Agrupación por participante en `Leaderboard.tsx` y `MiEquipo.tsx`.
5. Modal "Agregar participante" en `MiEquipo.tsx` (Stripe + Transferencia).
6. QA end-to-end con torneo `es_prueba=true`: 3 participantes con tarjeta (validar que el total cobrado por Stripe = `Math.ceil((costo×3 + 348) / 0.95824)`) → agregar 1 extra con transferencia → validar en Finanzas → captura con selector → leaderboard individual.

## Riesgos y mitigación
- **BD**: columnas nullable con defaults → cero riesgo en datos viejos.
- **Inscripción nueva**: aislada por `modalidad === 'JUNIOR'` → MARLIN/SABALO intactos.
- **Cobro Stripe**: reutiliza la fórmula ya probada en `MetodoPagoSelection.tsx`, solo cambia el subtotal de entrada (`costo × N` en vez de `costo`). Sin riesgo de divergencia con MARLIN.
- **Sync pago**: trigger único centralizado evita inconsistencias.
- **Offline**: versionar schema IndexedDB para `participante_id` nuevo.
- **Reversibilidad**: cambios aditivos, sin borrado.

