

## Plan: Consolidar a un único torneo activo + limpiar huérfanos

### Decisión confirmada
Único torneo activo: **"Torneo MDG Jr 2026"** (el que ya tiene la inscripción válida de Mariano).

### Acciones

**1. Identificar el torneo correcto**
Confirmar el `id` exacto de "Torneo MDG Jr 2026" antes de borrar nada.

**2. Migrar inscripciones huérfanas (si las hay)**
Si algún torneo a borrar tiene inscripciones reales (PAGADO o EN_REVISION), reapuntarlas a "Torneo MDG Jr 2026" antes de eliminar. Mariano ya está en el correcto, pero validamos por seguridad.

**3. Eliminar los otros 7 torneos**
Usar el trigger `delete_torneo_cascade` ya existente, que borra en orden: leaderboard → capturas → inscripcion_pollas → inscripciones → participantes → equipos. Esto limpia automáticamente cualquier dato basura asociado a torneos viejos de prueba.

```sql
DELETE FROM public.torneos
WHERE activo = true
  AND nombre <> 'Torneo MDG Jr 2026';
```

**4. Asegurar singularidad**
Forzar `activo = true` solo en "Torneo MDG Jr 2026" y `activo = false` en cualquier otro que quede en la base (incluso finalizados).

**5. Limpiar equipos huérfanos restantes**
Después del cascade, borrar equipos creados hoy sin participantes ni inscripción (los 6 de Joab + cualquier residual):

```sql
DELETE FROM public.equipos
WHERE created_at::date = '2026-04-20'
  AND NOT EXISTS (SELECT 1 FROM public.participantes p WHERE p.equipo_id = equipos.id)
  AND NOT EXISTS (SELECT 1 FROM public.inscripciones i WHERE i.equipo_id = equipos.id);
```

**6. Verificación final**
Consultar:
- `SELECT count(*) FROM torneos WHERE activo = true` → debe ser **1**
- `SELECT nombre FROM torneos WHERE activo = true` → debe ser "Torneo MDG Jr 2026"
- Inscripción de Mariano sigue intacta y visible en Finanzas.

### Lo que NO se toca
- Inscripción válida de Mariano.
- RLS, edge functions, Stripe, capturas.
- Código frontend (eso va en otro plan separado de hardening).
- Plan Junior multi-hijos (sigue en memoria).

### Riesgo
Si alguno de los 7 torneos a borrar contenía datos reales que olvidamos migrar, se perderán. Mitigación: la consulta de verificación previa (paso 2) los detecta antes del DELETE; si aparecen, paramos y migramos primero.

### Comunicación posterior
- Joab: WhatsApp para reintentar inscripción (ya con un solo torneo activo, no habrá ambigüedad).
- Mariano: ninguna acción (ya está bien).

