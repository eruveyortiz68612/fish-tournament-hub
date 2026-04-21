

# Fusionar los dos equipos JUNIOR de la familia Diaz en uno solo

## Estado actual (verificado en BD)

| Equipo | ID | Cuenta dueña | Participantes | Inscripción |
|---|---|---|---|---|
| "Alfonso Diaz Hernandez" | `388f3dd4` | `poncho2000@hotmail.com` ✅ correcto | Alfonso Diaz Barquin (responsable, user_id OK) + Alfonso hijo | PAGADA Stripe |
| "Eugenio Diaz Hernandez" | `6b717e0b` | `ponchodiaz@gmail.com` (legacy) | Eugenio hijo (user_id mal asignado al niño) + duplicado "Alfonso Diaz Barquin " sin user_id | PAGADA Stripe |

Sin capturas ni pollas asociadas a ninguno → fusión sin pérdida de datos.

## Resultado esperado

Un solo equipo JUNIOR bajo `poncho2000@hotmail.com`, con un responsable (el papá) y dos hijos (Alfonso y Eugenio). Las dos inscripciones pagadas se conservan independientes (cada una documenta el cobro real de cada hijo). El papá ve y gestiona ambos hijos desde una sesión.

## Cambios SQL

Ejecutar en una migración (DELETE/UPDATE no se pueden hacer con la herramienta de inserción de datos según las reglas, así que migración SQL):

1. **Mover el hijo Eugenio al equipo bueno**:
   ```sql
   UPDATE participantes
   SET equipo_id = '388f3dd4-3408-4e7a-8427-2c9507ad788a',
       es_responsable = false,
       user_id = NULL  -- quitar el user_id mal asignado al niño
   WHERE id = '70379b44-b494-49ca-aa51-09f634defced';  -- Eugenio
   ```

2. **Mover la inscripción del equipo viejo al equipo bueno** (queda como segunda inscripción del mismo equipo):
   ```sql
   UPDATE inscripciones
   SET equipo_id = '388f3dd4-3408-4e7a-8427-2c9507ad788a',
       agregado_post_inscripcion = true  -- marcar como inscripción extra para no chocar con el índice único
   WHERE id = 'd1446f47-170f-4ceb-9e2e-5079c7032952';
   ```
   También actualizar `participantes.inscripcion_id` de Eugenio para que apunte a esa misma inscripción (ya apunta correctamente, no cambia).

3. **Borrar el participante duplicado "Alfonso Diaz Barquin " del equipo viejo** (era el adulto mal duplicado, sin user_id, ya no necesario porque el adulto real ya existe en el equipo bueno):
   ```sql
   DELETE FROM participantes WHERE id = '9f0301ce-b78c-4e43-8b67-9309779241ca';
   ```

4. **Borrar el equipo viejo vacío**:
   ```sql
   DELETE FROM equipos WHERE id = '6b717e0b-ece1-4352-af90-d3fb5be1f700';
   ```

5. **Verificación final** (query post-migración):
   ```sql
   SELECT e.nombre, p.nombre, p.es_responsable, p.user_id, pr.email
   FROM equipos e
   JOIN participantes p ON p.equipo_id = e.id
   LEFT JOIN profiles pr ON pr.user_id = p.user_id
   WHERE e.id = '388f3dd4-3408-4e7a-8427-2c9507ad788a';
   ```
   Debe devolver: 1 responsable (Alfonso Barquin con email `poncho2000@hotmail.com`) + 2 hijos (Alfonso Hernandez, Eugenio Hernandez) sin user_id.

## Sobre la cuenta `ponchodiaz@gmail.com`

Queda activa pero sin equipo asociado. **No se borra** (puede tener sesiones, sería destructivo y no es necesario para el objetivo). El papá simplemente debe usar `poncho2000@hotmail.com` de aquí en adelante. Si quiere, después puede pedir borrar la otra cuenta por separado.

## Lo que NO se toca

- Pagos en Stripe (ambos cobros son válidos y reales).
- Las inscripciones siguen ambas como PAGADAS.
- Capturas (no hay).
- Lógica de la app (los cambios de UI ya hechos en `Equipos.tsx` y `MiEquipo.tsx` ya muestran correctamente equipos JUNIOR con múltiples hijos bajo un responsable).

## Verificación visual post-fusión

1. Login con `poncho2000@hotmail.com` → `/mi-equipo` debe mostrar ambos hijos (Alfonso + Eugenio) con badges PAGADO y permitir registrar capturas para cualquiera.
2. `/equipos` (vista admin) debe mostrar una sola fila JUNIOR: "Alfonso Diaz Hernandez, Eugenio Diaz Hernandez / Alfonso Diaz Barquin / 2 integrantes".
3. `/registrar-captura` debe presentar el selector "¿Quién pescó?" con ambos hijos.

