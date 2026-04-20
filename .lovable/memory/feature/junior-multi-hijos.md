---
name: Junior multi-participante
description: JUNIOR — 1 responsable + N participantes con cobro proporcional, comisión Stripe estándar, captura individual y leaderboard por participante.
type: feature
---
# Entrega 1 COMPLETA (en producción, fase de inscripciones)

## BD (migración aplicada)
- `participantes`: `es_responsable`, `fecha_nacimiento`, `estado_pago`, `inscripcion_id`, `agregado_post_inscripcion`.
- `inscripciones`: `agregado_post_inscripcion` (default false). UNIQUE `(equipo_id, torneo_id)` reemplazado por índice parcial `WHERE agregado_post_inscripcion = false`. Igual para `uniq_inscripcion_pagada_*` → solo restringe la inscripción ORIGINAL pagada por equipo+torneo; las extras pueden coexistir y pagarse libremente.
- `capturas`: `participante_id` (nullable, fallback por equipo).
- Trigger `sync_participantes_pago`: al pasar `inscripciones.estado_pago` a PAGADO/RECHAZADO, propaga a `participantes` por `inscripcion_id`. Cubre Stripe webhook + validación manual de transferencia.
- E2E validado en sandbox: 2 hijos con tarjeta + 3er hijo con transferencia + capturas individuales + leaderboard por participante. Todo OK.

## Flujo inscripción JUNIOR (Inscripcion.tsx)
- Detección por `torneo.modalidad === 'JUNIOR'` → `ParticipantesJuniorForm` (responsable + N participantes + modalidad única).
- Cobro = `costo_inscripcion × N`. Comisión Stripe: `Math.ceil((subtotal + 348) / 0.95824)` (igual que MARLIN).
- Stripe: 1 line item `quantity = N`. Transferencia: subtotal sin comisión.
- Inserción atómica: 1 equipo + 1 responsable (`es_responsable=true`, `user_id=auth`) + N participantes (`es_responsable=false`), todos con `inscripcion_id`.
- Estado inicial: `PENDIENTE_PAGO` (Stripe) o `EN_REVISION` (transferencia). Trigger los activa al confirmar pago.

## Agregar participante después (MiEquipo.tsx)
- Botón "Agregar participante" visible si: `modalidad === 'JUNIOR'` + `isResponsable` + torneo no finalizado/cerrado.
- `AgregarParticipanteModal`: 1 inscripción extra (`agregado_post_inscripcion=true`), método Stripe o transferencia.
- Mientras `estado_pago !== 'PAGADO'`: badge en lista, no aparece en captura ni leaderboard.

## Captura JUNIOR (RegistrarCaptura.tsx)
- Carga participantes del equipo con `estado_pago='PAGADO'` y `es_responsable=false`.
- Si >1 participante → `Select` obligatorio "¿Quién pescó?".
- Si =1 → asignación automática + nota visual.
- Persiste `participante_id` en insert online y en `OfflineCaptura` (offline).

## Offline (offlineDB.ts v3 + useOffline.ts)
- `DB_VERSION` bumped a 3. `OfflineCaptura.participante_id` opcional.
- `syncCaptura` upsert incluye `participante_id`.

## Leaderboard JUNIOR (Leaderboard.tsx)
- Si `modalidad === 'JUNIOR'` → agrupa por `participante_id` (key `part:<id>`).
- Capturas sin `participante_id` → fallback por equipo (key `equipo:<id>`).
- Muestra nombre del participante + nombre del equipo familiar como subtítulo.
- Cache offline guarda la misma estructura.

## Mi Equipo JUNIOR (MiEquipo.tsx)
- Lista con badge `Pagado/En revisión/Pendiente/Rechazado` por participante.
- Indicador "Responsable" en quien lo es.
- Contador "X activos · Y pendientes".

## Riesgos cubiertos
- MARLIN/SABALO intactos (rama por modalidad).
- Datos viejos: defaults en columnas + backfill `inscripcion_id`.
- Reembolso/rechazo: trigger marca participantes `agregado_post_inscripcion=true` como RECHAZADO; los originales se quedan PAGADO.
- Idempotencia offline: el upsert con `participante_id` no rompe sync de capturas viejas (campo nullable).

## Entrega 2 (futura, no iniciada)
Panel de fusión de inscripciones legacy en un solo responsable. Mantener `equipo_origen_id` para reversibilidad.
