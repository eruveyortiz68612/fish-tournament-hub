## Contexto: dos premiaciones distintas

El reglamento de Sábalo define **dos premiaciones independientes** que hoy se mezclan conceptualmente:

| Premiación | Página | Cómo se calcula | Estado actual |
|---|---|---|---|
| **Campeón del torneo** (C&R Sábalo, 5 primeros lugares + Primer Sábalo del día) | `/leaderboard` | Ranking general por puntos | Ya existe, **no se toca** |
| **Polla de Sábalo $4,000** | `/pollas` | Ranking sólo de pescadores inscritos a la polla, bolsa dividida 50% día 1 / 50% día 2 | Necesita rehacerse |

El leaderboard general (`/leaderboard`) no tiene nada que ver con la premiación de las pollas. Esta tarea **sólo** modifica `/pollas`.

## Reglas del reglamento de Sábalo a implementar en /pollas

- Inscripción **individual por pescador** (no por equipo).
- Ganador = pescador inscrito al torneo Y a la polla con el **mayor puntaje**.
- Bolsa se reparte **50% día 1 / 50% día 2**.
- Si el día 1 queda desierto → 100% al ganador del día 2.
- Si toda la polla queda desierta → se reintegra **90%** a los inscritos (cálculo mostrado, no se ejecuta reembolso automático).

## Estado actual del módulo `/pollas` y problemas

`src/pages/Pollas.tsx` hoy:

- Agrupa por **equipo** → debe ser por pescador en Sábalo.
- Muestra un único ranking acumulado → debe separar día 1 / día 2.
- No considera "desierto" ni el 90% de reintegro.
- Suma todas las capturas publicadas sin filtrar por fecha del torneo.

## Cambios

Sólo afectan a modalidad SABALO. Marlín queda fuera de alcance en esta iteración.

### 1. Fecha de inicio del torneo

Migración: `ALTER TABLE torneos ADD COLUMN fecha_inicio date;`

Necesario para clasificar cada captura como día 1 o día 2 a partir de `hora_captura::date`. El admin puede editarlo desde el form de torneos (input `date`).

### 2. `src/pages/Pollas.tsx` — sólo el bloque SABALO

- Consultar `capturas` incluyendo `participante_id, hora_captura`.
- Consultar `participantes` (nombre, equipo_id) para mostrar el pescador.
- Calcular para cada polla SABALO:
  - **Día 1**: capturas con `hora_captura::date = fecha_inicio`, ranking por pescador, bolsa = `totalAcumulado * 0.5`.
  - **Día 2**: idem con `fecha_fin`, bolsa = `totalAcumulado * 0.5`.
  - Si día 1 sin pescadores con puntos > 0 y el día 1 ya cerró → bolsa día 2 = 100% (etiqueta "Día 1 desierto").
  - Si ambos días desiertos y torneo `finalizado` → estado "Desierta — 90% reintegrable", monto sugerido por inscrito = `aporte * 0.9`.
- UI: dentro de la card de la polla Sábalo, `Tabs` con "Día 1", "Día 2" y "General" (suma referencial).

Para modalidades distintas a SABALO (Marlín), el código actual queda intacto.

### 3. `src/pages/Reglamento.tsx`

En el bloque Categorías de Sábalo, una línea breve aclarando el reparto 50/50 y el desierto 90% — para que la UI del reglamento concuerde con `/pollas`.

## Archivos a tocar

- `supabase/migrations/<nueva>.sql` — `fecha_inicio date` en `torneos`.
- Form de edición de torneos (en `src/pages/Admin.tsx` o el componente correspondiente) — input `fecha_inicio`.
- `src/pages/Pollas.tsx` — rama SABALO con día 1 / día 2 por pescador.
- `src/pages/Reglamento.tsx` — nota del 50/50 y desierto.

## Explícitamente fuera de alcance

- `/leaderboard` (Campeón del torneo) — no se modifica.
- Pollas de Marlín.
- Ejecución automática del reembolso 90%; Finanzas lo procesa manualmente.
- PDF de premiación de polla.
