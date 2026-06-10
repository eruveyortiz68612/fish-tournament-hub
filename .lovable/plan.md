## Objetivo

Cambiar el contador del leaderboard para que muestre **3 bloques adaptativos** y solo arranque hacia el cierre de báscula cuando empiecen las actividades de cada día. Antes de eso, hace cuenta regresiva al inicio del torneo / inicio del Día 2.

## Horarios SÁBALO (hora Veracruz, UTC-6)

| Evento | Día 1 (12 jun) | Día 2 (13 jun) |
|---|---|---|
| Inicio actividades | 6:00 am | 6:00 am |
| Cierre báscula | 7:00 pm | 6:00 pm |

## Lógica del contador

Comparando la hora actual contra los 4 hitos (`inicioDia1`, `cierreDia1`, `inicioDia2`, `cierreDia2`):

1. `now < inicioDia1` → **"Inicio del torneo · Día 1"**, target = `inicioDia1`.
2. `inicioDia1 ≤ now < cierreDia1` → **"Cierre de báscula · Día 1"**, target = `cierreDia1`.
3. `cierreDia1 ≤ now < inicioDia2` → **"Báscula cerrada · Día 1"** (mensaje informativo) y debajo cuenta regresiva **"Inicio del torneo · Día 2"**, target = `inicioDia2`.
4. `inicioDia2 ≤ now < cierreDia2` → **"Cierre de báscula · Día 2"**, target = `cierreDia2`.
5. `now ≥ cierreDia2` → **"Báscula cerrada"** (sin contador).

El aviso "¡última hora!" (≤30 min, color destructivo) solo aplica cuando el target es un cierre de báscula, no un inicio.

## Formato 3 bloques adaptativo

Siempre exactamente 3 bloques, eligiendo según tiempo restante:

- Si quedan ≥ 1 día → **DD : HH : MM**
- Si queda < 1 día → **HH : MM : SS**

## Cambios técnicos

Solo se modifica `src/components/leaderboard/CierreBasculaCountdown.tsx`:

- Añadir `inicioHour: 6` a `HORARIOS.SABALO` junto a las horas de cierre.
- Calcular los 4 deadlines y elegir target + label con la tabla de arriba.
- En el caso 3, mostrar badge/etiqueta superior "Báscula cerrada · Día 1" y el contador apuntando al inicio del Día 2.
- Variable `isCierre` para saber si aplica estilo "última hora".
- Render: 3 bloques según el formato adaptativo, mismos estilos/diseño actuales.

No se toca `Leaderboard.tsx`, ni la base de datos, ni nada más.