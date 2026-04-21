

# Arreglar dos problemas: equipos duplicados huérfanos + columnas confusas en JUNIOR

## Problema 1 — Se crean equipos vacíos cada intento fallido

En la BD hay **7 equipos huérfanos** (sin participantes y sin inscripción), todos del mismo usuario "Juan Miguel velez quintero", creados cada vez que intentó inscribirse y algo falló a mitad.

**Por qué pasa**: en `src/pages/Inscripcion.tsx` el orden es:
1. Crea el `equipo` (línea 374).
2. Después intenta crear los `participantes` (línea 438).
3. Después la `inscripcion` (línea 476).

Si el paso 2 o 3 falla (RLS, validación, red, usuario cierra app, etc.), el equipo del paso 1 queda huérfano. Y la lógica de "reutilizar equipo reciente" (línea 359-367) busca por `participantes.user_id = user.id`, pero como los participantes nunca se crearon, no encuentra nada y el siguiente intento crea OTRO equipo nuevo.

**Solución**: cambiar la condición de reutilización para detectar también equipos huérfanos del mismo usuario. La "huella" de quién creó el equipo se puede inferir por el nombre + capitán + ventana de tiempo + el hecho de que ningún otro usuario haya tomado ese equipo.

```text
Antes:  busca equipos con participantes(user_id = me) creados <60s
Después: busca equipos con (participantes user_id=me) O (sin participantes Y mismo nombre/capitán Y <10 min Y nadie más en él)
```

Específicamente, ampliar la búsqueda en `Inscripcion.tsx` líneas 358-371:
- Mantener la búsqueda actual por participantes.
- Añadir una segunda query: `equipos` creados en los últimos 10 minutos donde el `nombre` y `capitan` coincidan con lo que el usuario está enviando ahora, y que NO tengan participantes todavía. Reutilizar el primero que matche.

Esto cubre el caso real del bug: el usuario reintenta con el mismo nombre/capitán, y en vez de crear un equipo más, reusa el huérfano.

**Limpieza de los 7 huérfanos existentes** (migración SQL):
- Borrar los 7 equipos sin participantes y sin inscripción creados por usuarios no-staff. Cero riesgo: nada apunta a ellos.

## Problema 2 — Tabla en /equipos muestra columnas confusas para JUNIOR

En la captura, el header dice "Equipo / Capitán" pero para torneos JUNIOR debería decir "Participante / Adulto Responsable" (esto YA está implementado en headers, líneas 322-323 de `Equipos.tsx`), pero **el contenido de las celdas sigue mostrando**:

| Celda | Muestra ahora | Debería mostrar (JUNIOR) |
|---|---|---|
| Columna 1 | "Equipo Juan Miguel velez quinteto" (= `equipo.nombre`) | Nombre(s) del/los hijo(s) participante(s) |
| Columna 2 | "Juan Miguel velez quinteto" (= `equipo.capitan`) | Adulto responsable (= `equipo.capitan`, ya correcto) |
| Columna 3 | "4" (= total de filas en participantes) | Cantidad de hijos (= participantes con `es_responsable=false`) |

Además, el switch JUNIOR/normal usa `selectedTorneoData?.modalidad === 'JUNIOR'`, que **solo funciona cuando hay un torneo seleccionado**. Cuando está en "Todos los Torneos" la vista JUNIOR no se activa y se mezcla con MARLIN. Hay que detectar la modalidad por equipo, no por filtro global.

**Solución en `src/pages/Equipos.tsx`**:

1. Determinar la modalidad **por equipo** usando la inscripción que ya cargamos (`inscripciones[].torneo_id` → cruzar con `torneos[].modalidad`). Para esto incluir `torneos.modalidad` en el select de inscripciones (línea 134-137).

2. Para cada fila JUNIOR:
   - **Columna "Participante"**: listar `participantes.filter(p => !p.es_responsable).map(p => p.nombre).join(', ')`. Si está vacío, mostrar `equipo.nombre` como fallback.
   - **Columna "Adulto Responsable"**: `equipo.capitan` (ya correcto).
   - **Columna "Integrantes"**: contar solo `participantes.filter(p => !p.es_responsable).length`.

3. Para filas MARLIN/SABALO: mantener el comportamiento actual (`equipo.nombre`, `equipo.capitan`, total participantes).

4. Headers: cambiar a etiquetas neutras cuando la vista es mixta ("Todos los Torneos") — usar "Equipo / Participante" combinado, o detectar por fila.

Aplicar el mismo cambio dentro del modal de detalle (líneas 367-374 muestran "Adulto Responsable" como header pero también se aplica el mismo principio al listado de participantes dentro del modal — eso ya está bien).

## Lo que NO se toca

- Lógica de inscripción JUNIOR (responsable + hijos).
- RLS, edge functions, finanzas.
- Equipos legacy ya migrados.
- Vista MARLIN/SABALO en /equipos.

## Orden de ejecución

1. Migración SQL: borrar los 7 equipos huérfanos.
2. `src/pages/Inscripcion.tsx`: ampliar lógica de reutilización para detectar equipos huérfanos del mismo nombre/capitán <10 min.
3. `src/pages/Equipos.tsx`:
   - Incluir `torneos(modalidad)` en el select de inscripciones.
   - Calcular `isJunior` por equipo (no por filtro global).
   - Renderizar nombre de hijos + count de hijos en filas JUNIOR.
4. Verificar visualmente que la tabla muestre correctamente el caso de "Eugenio Diaz Hernandez / Alfonso Diaz Barquin / 2".

