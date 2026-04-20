

## Plan: Evitar duplicación de participantes en reintentos de inscripción

### Diagnóstico

Caso real: equipo "Alfonso Diaz Hernandez" (id `388f3dd4...`), torneo Junior. El usuario hizo clic en "Pagar con Stripe" 4 veces (timestamps 00:02:06, :20, :24, :38). Resultado:
- ✅ 1 sola inscripción (unique index `uniq_inscripcion_activa_por_equipo_torneo` la protege)
- ✅ 1 solo equipo (lógica de "reuse" en líneas 325-355 funciona)
- ❌ **8 participantes** (2 reales × 4 inserts) — no hay protección de duplicado

### Causa raíz

En `src/pages/Inscripcion.tsx`, el flow `handleMetodoPagoSubmit`:
1. Inserta participantes (líneas 358-412) **antes** de crear la inscripción.
2. Cuando el insert de inscripción falla por unique index (líneas 425-439), los participantes **ya quedaron insertados**.
3. En el siguiente clic, el `equipo_id` se reutiliza, pero los participantes se vuelven a insertar (no hay check).

El `submittingRef` solo bloquea clics simultáneos en el mismo render, no clics sucesivos cuando el usuario esperó a que el botón se reactivara (caso típico cuando el popup de Stripe no abrió o lo cerró).

### Cambios

**1. Limpieza de datos (migración SQL)** — eliminar 6 participantes duplicados del equipo `388f3dd4-3408-4e7a-8427-2c9507ad788a`, conservando los 2 más antiguos (Alfonso Diaz Hernandez `18714ed4` y Alfonso Diaz Barquin `4ec7e65c`):

```sql
DELETE FROM participantes
WHERE equipo_id = '388f3dd4-3408-4e7a-8427-2c9507ad788a'
  AND id NOT IN (
    '18714ed4-22ec-43ce-b4b6-81376540f081',
    '4ec7e65c-30d4-41cf-8c13-6a9fbb481c08'
  );
```

**2. Prevención en código (`src/pages/Inscripcion.tsx`)**

Antes de insertar participantes (líneas 358-412), verificar si ya existen para ese `equipo_id`:

```ts
const { count: existingCount } = await supabase
  .from("participantes")
  .select("*", { count: "exact", head: true })
  .eq("equipo_id", equipoId);

if (existingCount && existingCount > 0) {
  console.log("Participantes ya existen para este equipo, saltando insert");
} else {
  // insert actual...
}
```

Aplicar tanto en la rama Junior (línea 358) como en la rama normal (línea 386).

**3. Reordenar el flow para que la inscripción sea lo primero (defensa adicional)**

Reorganizar `handleMetodoPagoSubmit` para crear la inscripción **inmediatamente después** del equipo, y solo crear participantes si la inscripción se creó exitosamente. Esto previene que un fallo de unique index deje participantes huérfanos.

Orden actual: equipo → participantes → inscripción → pollas → checkout
Orden nuevo: equipo → **inscripción** → participantes → pollas → checkout

### Archivos a tocar

- `supabase/migrations/<nuevo>.sql` — eliminar 6 participantes duplicados del equipo de Alfonso.
- `src/pages/Inscripcion.tsx` — agregar check de participantes existentes antes del insert + reordenar flow para crear inscripción antes que participantes.

### Lo que NO se hará

- No se agrega unique constraint en `participantes(equipo_id, nombre)` — algunos torneos podrían tener legítimamente dos personas con el mismo nombre. La defensa por código es suficiente.
- No se modifica la lógica de reuse de equipo (ya funciona bien).
- No se toca el `submittingRef` (cumple su propósito para clicks instantáneos).

