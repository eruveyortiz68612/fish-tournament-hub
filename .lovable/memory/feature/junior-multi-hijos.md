---
name: Junior multi-participante
description: JUNIOR permite 1 responsable + N participantes con cobro proporcional, comisión Stripe estándar, 2 métodos de pago, agregar después.
type: feature
---
# Entrega 1 implementada (en producción, fase de inscripciones)

## BD (migración aplicada)
- `participantes`: `es_responsable`, `fecha_nacimiento`, `estado_pago`, `inscripcion_id`, `agregado_post_inscripcion`.
- `capturas`: `participante_id` (nullable, fallback por equipo).
- Trigger `sync_participantes_pago`: cuando `inscripciones.estado_pago` pasa a PAGADO/RECHAZADO, propaga al participante vinculado por `inscripcion_id`. Cubre Stripe webhook y validación manual de transferencia.
- Backfill: vinculó `participantes.inscripcion_id` a la inscripción más reciente por equipo.

## Flujo inscripción JUNIOR (Inscripcion.tsx)
- Detección por `torneo.modalidad === 'JUNIOR'` → usa `ParticipantesJuniorForm` (responsable + N participantes + modalidad única).
- Cobro = `costo_inscripcion × N`. Comisión Stripe igual que MARLIN: `Math.ceil((subtotal + 348) / 0.95824)`.
- Stripe: 1 line item con `quantity = N`. Transferencia: subtotal sin comisión.
- Inserción: 1 equipo + 1 responsable (`es_responsable=true`, `user_id=auth`) + N participantes (`es_responsable=false`), todos vinculados a la misma inscripción.
- Estado inicial: `PENDIENTE` (Stripe) o `EN_REVISION` (transferencia). Trigger los activa al confirmar pago.

## Componentes creados
- `src/components/inscripcion/ParticipantesJuniorForm.tsx` — formulario dinámico.
- `src/components/equipo/AgregarParticipanteModal.tsx` — modal para agregar 1 participante extra después con Stripe o transferencia (listo para integrar en `MiEquipo.tsx` con botón visible si responsable + JUNIOR + torneo no iniciado).

## Pendiente para Entrega 1.1 (no bloqueante)
- **Integrar botón "Agregar participante" en `MiEquipo.tsx`** usando `AgregarParticipanteModal`. La pieza está construida; falta el botón visible cuando `es_responsable=true && modalidad==='JUNIOR' && !cerrado_capturas`.
- **Selector "¿Quién pescó?" en `RegistrarCaptura.tsx`** para JUNIOR cuando hay >1 participante PAGADO; guardar `participante_id`.
- **Versionar IndexedDB** (`offlineDB.ts` `DB_VERSION` → 3) para llevar `participante_id` en capturas offline; propagar en `useOffline.ts` `syncCaptura`.
- **Leaderboard JUNIOR**: agrupar por `participante_id` cuando exista, fallback por equipo.
- **Mi Equipo JUNIOR**: lista de participantes con badge `PAGADO/PENDIENTE/EN_REVISION`.

## Riesgos cubiertos
- MARLIN/SABALO intactos (rama por modalidad).
- Datos viejos: defaults en columnas + backfill `inscripcion_id`.
- Reembolso/rechazo: trigger marca participantes agregados después como RECHAZADO; los originales se quedan PAGADO (no es destructivo).

## Entrega 2 (futura, no iniciada)
Panel de fusión de inscripciones legacy en un solo responsable. Mantener `equipo_origen_id` para reversibilidad.
