

# Adaptar tarjeta "Equipos Inscritos" para torneos JUNIOR

## Problema

En el dashboard (`/`) la primera tarjeta dice **"Equipos Inscritos: 10"**. Para torneos MARLIN/SABALO tiene sentido (cada equipo es una unidad de competencia), pero el torneo activo actual es **JUNIOR**, donde la unidad real son los **niños participantes**, no los equipos. Un papá con 3 hijos cuenta como 1 equipo, lo cual subestima el verdadero número de inscritos.

## Solución

La tarjeta debe ser **dinámica según la modalidad del torneo activo**:

| Modalidad | Título | Valor | Descripción |
|---|---|---|---|
| MARLIN / SABALO | "Equipos Inscritos" | nº equipos pagados | "Equipos activos en competencia" |
| **JUNIOR** | **"Participantes Inscritos"** | **nº hijos pagados** (`es_responsable = false`) | **"Niños activos en competencia"** |

## Cambios

### 1. Función SQL `get_torneo_stats` (migración nueva)

Ampliar para devolver además `participantes_inscritos` (cuenta participantes con `es_responsable = false` cuyo equipo tiene una inscripción PAGADA en el torneo, sin duplicados).

```sql
-- Agregar columna participantes_inscritos al RETURNS TABLE
-- Subquery: COUNT(DISTINCT p.id) FROM participantes p
--   JOIN inscripciones i ON i.equipo_id = p.equipo_id
--   WHERE i.torneo_id = _torneo_id 
--     AND i.estado_pago = 'PAGADO'
--     AND p.es_responsable = false
```

### 2. `src/components/DashboardStats.tsx`

- Leer `torneoModalidad` desde `useAppBootstrap()` (ya disponible).
- Recibir `participantes_inscritos` del RPC.
- Construir la primera tarjeta condicionalmente:
  - Si `torneoModalidad === 'JUNIOR'` → título "Participantes Inscritos", valor = `participantes_inscritos`, descripción "Niños activos en competencia".
  - En otro caso → mantiene comportamiento actual (Equipos Inscritos).

## Lo que NO se toca

- Tarjetas 2-4 (Capturas Totales/Pendientes/Validadas).
- Vista `/equipos` (es admin, ahí sí tiene sentido ver equipos).
- RLS, Stripe, otras páginas.

## Orden de ejecución

1. Migración SQL: actualizar `get_torneo_stats` para incluir `participantes_inscritos`.
2. `DashboardStats.tsx`: leer modalidad y mostrar la tarjeta correcta.
3. Verificar visualmente en `/` que la tarjeta diga "Participantes Inscritos" con el conteo real de niños.

