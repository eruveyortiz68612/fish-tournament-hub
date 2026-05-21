## Objetivo

En modalidad **SÁBALO**, cuando el juez registra una captura **Hook & Measure (PESAJE)**, ingresa **largo (cm)** y **contorno (cm)**; el sistema calcula el **peso en kg** con la fórmula Ault-Luo y deriva el **puntaje**. Los reportes y leaderboard de Sábalo muestran el peso en **kg sin decimales**. El juez también puede capturar manualmente la **hora de la captura** para criterios de desempate.

## Fórmula (Ault & Luo, *Fisheries Research* 139, 2013, Eq. 11)

Unidades: L y G en cm, W en kg.

```text
W(kg) = 2.828
      + 0.0000296 · G²·L
      + 0.006123  · G·L
      − 0.008284  · G²
      + 0.1845    · G
      − 0.1943    · L
```

R²=0.9808, sesgo <1 %.

## Reglamento de puntaje Sábalo

| Tipo | Puntos |
|---|---|
| **C&R** (LIBERACION) | 100 fijos |
| **H&M** (PESAJE) | 1 pt por kg (`Math.floor(pesoKg)`) |
| **TAG** (ambos tipos) | +20 |

Desempate: hora de captura más temprana gana.

## Cambios

### 1. `src/lib/sabaloWeight.ts` (nuevo)
- `calcPesoSabaloKg(largoCm, contornoCm) → number` (ALE, sin redondear, valor interno).
- `calcPuntosSabalo(tipo, pesoKg, tag)`:
  - C&R: 100 (+20 TAG)
  - H&M: `Math.floor(pesoKg)` (+20 TAG)
- Rangos plausibles: largo 25–235 cm, contorno 10–150 cm (advertencia visual).

### 2. Migración BD
Columnas nuevas en `capturas` (nullable):
- `largo_cm numeric`
- `contorno_cm numeric`
- `peso_kg numeric` (valor exacto calculado, sin truncar)
- `hora_captura timestamptz` (editable por el juez; default `now()`)

### 3. `src/components/jueceo/CapturaManualDialog.tsx`
- Si torneo es SÁBALO:
  - Especie fija "Sábalo".
  - H&M: campos **Largo (cm)** y **Contorno (cm)**. UI en vivo: "Peso estimado: **N kg**" (entero, `Math.floor`) y "Puntos: N".
  - C&R: ocultar medidas; puntos = 100 (+20 TAG).
- **Nuevo campo "Hora de captura"** (`datetime-local`) en todas las modalidades, prellenado con `now()`, editable.
- Insert: guarda `largo_cm`, `contorno_cm`, `peso_kg` (exacto), `hora_captura`. Mirror interno `peso_lb = round(peso_kg × 2.2046)` solo respaldo (no se muestra en UI Sábalo).

### 4. `src/lib/torneoConfig.ts`
- Helper `esModalidadSabalo(m)`.

### 5. Visualización en kg para Sábalo
Ajustar presentación en:
- `src/pages/Leaderboard.tsx`
- `src/components/leaderboard/EquipoCapturasDialog.tsx`
- `src/components/jueceo/CapturaReview.tsx`
- Renders de captura en `Equipos.tsx` / `MiEquipo.tsx`

Regla:
- Torneo Sábalo → mostrar peso como **`Math.floor(peso_kg)` kg** (sin decimales); también largo, contorno y hora_captura.
- MARLIN/JUNIOR: sin cambios.
- Capturas empatadas en puntos: ordenar por `hora_captura ASC`.

### 6. Edge functions de PDF
Revisar `generar-recibo-pdf` (y similares) para imprimir kg enteros y hora de captura en torneos Sábalo. Solo presentación.

## Detalles técnicos

- Cálculo en cliente, recalculado con `useEffect` al cambiar largo/contorno.
- BD guarda `peso_kg` con precisión completa; **UI siempre redondea hacia abajo** (`Math.floor`) tanto para mostrar peso como para puntos.
- `hora_captura` como `timestamptz`; UI usa `datetime-local`.
- Sin cambios en `Reglamento.tsx`.

## Fuera de alcance

- Catch form público del equipo.
- Recalcular capturas históricas.
