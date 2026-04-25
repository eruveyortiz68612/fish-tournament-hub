## Aclaración importante

La **modalidad de participación** (muro / lancha) NO se guarda por participante — se guarda **a nivel inscripción** (`inscripciones.modalidad_participacion`), una sola por equipo JUNIOR. Esto es así porque toda la familia/equipo participa en la misma modalidad. El cambio será uno por equipo, no por persona.

Si lo que necesitas es algo diferente (modalidad por niño individual cuando hay varios hijos), avísame y rediseño — pero implicaría cambio de esquema de BD.

## Cambio propuesto

Solo aplica a **torneos JUNIOR** y solo visible para **Admins**.

### Ubicación
`src/pages/Equipos.tsx` — modal de detalle del equipo, dentro del bloque "Información de Inscripción" (líneas 452-498), agregar al lado del método de pago un campo editable de modalidad.

### UI nueva
- Mostrar fila adicional "Modalidad de Participación" con valor actual (muro / lancha / no definida).
- Si el usuario es Admin (`canRefund` ya implica ADMIN o FINANZAS — usaré `hasRole(ADMIN)` específicamente o reutilizo la check existente) Y el equipo es JUNIOR, junto al texto aparece un botón "Editar".
- Al pulsar, se reemplaza por un `Select` con opciones: **Pesca desde muro** / **Pesca desde lancha** + botones Guardar / Cancelar.
- Al guardar:
  1. `UPDATE inscripciones SET modalidad_participacion='muro'|'lancha' WHERE id=...` vía supabase client (RLS ya permite a Admin actualizar inscripciones).
  2. Insertar registro en `audit_log` con `accion='CAMBIO_MODALIDAD_PARTICIPACION'`, entidad `inscripciones`, valor anterior y nuevo.
  3. Toast de éxito y refrescar `equipos`/`inscripciones` para que el cambio se refleje en el modal y en el Leaderboard JUNIOR (que filtra por modalidad).

### Detalles técnicos
- Reutilizar `MODALIDADES_PARTICIPACION_JUNIOR` de `src/lib/torneoConfig.ts` para las opciones del select.
- Verificación de rol: agregar `const [isAdmin, setIsAdmin] = useState(false)` con check a `user_roles` (similar a como ya se hace `canRefund`), o reusar `canRefund` si confirmo que solo se setea para ADMIN. Reviso: actualmente `canRefund` se setea para ADMIN y FINANZAS. Para esta acción específica solo quiero ADMIN, así que añado nuevo flag `isAdmin`.
- El campo "Modalidad de Participación" siempre se muestra en lectura para JUNIOR (incluso a no-admins), pero solo Admin ve el botón Editar.
- No bloquear cambios aunque el torneo esté finalizado (es un dato de registro, no operativo) — pero sí mostrar advertencia visual si el torneo ya tiene capturas publicadas para esa modalidad.

### Fuera de alcance
- No se cambia el esquema de BD.
- No se permite cambiar la modalidad por participante individual (no existe el campo).
- No se modifica MARLIN/SABALO (no tienen modalidad de participación).
- No se modifica la edición de otros campos de la inscripción (total, método de pago, etc.).

### Resultado esperado
- En equipos JUNIOR el modal mostrará "Modalidad: Pesca desde muro" o "Pesca desde lancha".
- Admin verá botón "Editar" → cambia y guarda → se refleja en Leaderboard JUNIOR (que ya filtra por modalidad).
- Audit log registra cada cambio para trazabilidad.
