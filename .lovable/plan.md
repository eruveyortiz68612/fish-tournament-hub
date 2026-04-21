

# Sí, hay conflicto con los 12 equipos JUNIOR legacy. Hay que arreglarlo antes de publicar.

## El problema

Revisé los datos reales en BD: hay **12 equipos JUNIOR ya inscritos** (23 participantes en total) que tienen un patrón legacy incompatible con el nuevo flujo de "Agregar participante":

| Patrón legacy | Nuevo flujo espera |
|---|---|
| Ningún participante tiene `es_responsable = true` (los 23 están en `false`) | Para mostrar el botón "Agregar participante" se requiere `es_responsable = true` |
| El `user_id` del adulto que creó la cuenta está en el participante NIÑO (con `rol_en_equipo='Participante'`) | El `user_id` debe estar en el adulto responsable |
| El adulto está como participante separado con `rol_en_equipo='Adulto Responsable'` y `user_id=NULL` | El adulto es 1 fila aparte, marcado como `es_responsable=true`, con su propio `user_id` |

**Consecuencia si publicamos así:**
- Los 12 equipos legacy **NO verán el botón "Agregar participante"** en Mi Equipo (la condición `isResponsable && modalidad==='JUNIOR'` falla siempre).
- El adulto que pagó NO puede agregar a otro hijo desde la app.
- Tendría que pedir soporte manual o crear una nueva cuenta/equipo (lo que duplica datos y rompe la unicidad por torneo).

**Lo que SÍ funciona para legacy aún sin fix:**
- Captura individual: el selector "¿Quién pescó?" carga participantes con `estado_pago='PAGADO'` y `es_responsable=false` → los 2 hijos legacy entran perfecto. ✅
- Leaderboard JUNIOR por participante: agrupa por `participante_id`, no depende de `es_responsable`. ✅
- Aprobación masiva en Finanzas: el trigger `sync_participantes_pago` propaga el pago a todos los participantes vinculados por `inscripcion_id`. ✅ (verificado en BD: el trigger ya está activo).

El único bloqueo es el botón "Agregar participante".

## Solución: backfill puntual + ajuste defensivo en UI

### Paso 1 — Migración de backfill (1 sola query, reversible, no destructiva)

Para cada equipo JUNIOR legacy con inscripción `PAGADO`:
1. Identificar al **adulto** = participante con `rol_en_equipo ILIKE '%adulto%' OR ILIKE '%responsable%'`.
2. Identificar al **niño con user_id** = participante con `rol_en_equipo ILIKE '%participante%'` y `user_id IS NOT NULL`.
3. **Mover** el `user_id` del niño al adulto (el adulto es quien creó la cuenta originalmente — el `user_id` se asignó mal al niño en la versión vieja del form).
4. **Marcar** al adulto con `es_responsable = true`.
5. Marcar al adulto con `rol_en_equipo = 'Responsable'` (normalizado).

Resultado: el adulto queda como responsable con `user_id` real → el botón aparece, los datos visualmente quedan correctos en Mi Equipo, y los hijos siguen apareciendo en captura/leaderboard porque no se les toca `es_responsable=false`.

**Datos afectados**: 12 equipos × 2 filas modificadas = 24 updates. Cero borrados, cero inserts. Cero impacto en MARLIN/SABALO.

### Paso 2 — Ajuste defensivo en `MiEquipo.tsx` (cinturón + tirantes)

Cambiar la detección de `isResponsable` para que también funcione si por alguna razón el backfill no cubre algún caso edge:

```ts
// Antes:
const responsable = partsList.find(p => p.user_id === user.id && p.es_responsable);

// Después:
const responsable = partsList.find(p => 
  p.user_id === user.id && (
    p.es_responsable === true || 
    p.rol_en_equipo?.toLowerCase().includes('responsable') ||
    p.rol_en_equipo?.toLowerCase().includes('adulto')
  )
);
```

Esto cubre cualquier equipo legacy que el backfill por algún motivo no toque, sin alterar el comportamiento del flujo nuevo (donde `es_responsable=true` ya está bien seteado).

### Paso 3 — Validación post-backfill (queries de verificación)

Después de la migración, correr en BD:
- Cada equipo JUNIOR pagado debe tener exactamente 1 participante con `es_responsable=true`.
- Ese participante debe tener `user_id IS NOT NULL`.
- El `user_id` del responsable debe coincidir con el `user_id` que antes tenía el niño.

Si todo cuadra → publicar.

## Lo que NO se toca

- Equipos MARLIN / SABALO (no usan `es_responsable`).
- Capturas legacy.
- Inscripciones, pagos, montos.
- Trigger `sync_participantes_pago` (ya funciona).
- RLS, edge functions, fixes de seguridad pospuestos.

## Riesgos

- **Casi nulos**: el backfill solo cambia 2 columnas en 24 filas, todas reversibles con un UPDATE inverso.
- **Edge case detectado**: el equipo de "Mía Uribesalgo Capellini" está en `PENDIENTE_PAGO` (no PAGADO). El backfill lo incluirá igual para que cuando pague, ya esté listo. Sin riesgo.
- **Equipo "peipto"** (RECHAZADO, 1 participante): el backfill lo ignorará por no tener un patrón adulto+niño claro. No afecta porque está rechazado.

## Orden

1. Aplicar migración SQL de backfill.
2. Editar `src/pages/MiEquipo.tsx` con la detección defensiva.
3. Correr queries de validación.
4. Publicar.

Una vez aprobado entro en modo default y lo aplico.

