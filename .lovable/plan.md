## Objetivo
1. En modalidad **Sábalo (PESAJE)**, los puntos por peso deben considerar el **primer decimal**, truncando (ej. 12.37 kg → 12.3 pts). Los bonos (+100 liberación, +20 TAG) siguen siendo enteros.
2. Documentar la **fórmula del peso** en el reglamento de sábalo.

## Cambios

### 1. Fórmula de puntos — `src/lib/sabaloWeight.ts`
En `calcPuntosSabalo` (rama PESAJE), reemplazar el redondeo entero por truncado a 1 decimal:

```ts
// antes
puntos = Math.max(0, Math.floor(Number(pesoKg) || 0));
// después
puntos = Math.max(0, Math.floor((Number(pesoKg) || 0) * 10) / 10);
```

`+100` (liberado) y `+20` (TAG) sin cambios. El total puede tener 1 decimal (ej. 12.3 + 100 + 20 = 132.3).

### 2. Schema DB — migración
Hoy `public.capturas.puntos` es `integer`, lo que truncaría el decimal al guardar. Cambiar a `numeric(10,1)` para soportar 1 decimal sin perder precisión. Sumas y orden del leaderboard funcionan igual (123.9 gana sobre 123.4).

### 3. Formulario de revisión — `src/components/jueceo/CapturaReview.tsx`
- Inputs `puntos`, `peso_lb`, `longitud_in`: usar `parseFloat` en lugar de `parseInt` donde aplica a sábalo.
- Input de `puntos` con `step="0.1"`.
- Mostrar puntos calculados con `toFixed(1)` cuando la modalidad sea sábalo.

### 4. Reglamento — `src/pages/Reglamento.tsx` (tab sábalo)
Después de la "Tabla de Puntuación" (línea ~261), agregar una nueva `Card` titulada **"Fórmula de cálculo del peso (H&M)"** con:
- Explicación: el peso en kg se calcula a partir del largo (L) y contorno (G) en cm, según el modelo ALE de Ault & Luo (2013), *Fisheries Research* 139, Eq. 11.
- Fórmula formateada (monoespaciada / bloque):

  ```
  W(kg) = 2.828
        + 0.0000296 · G² · L
        + 0.006123  · G · L
        − 0.008284  · G²
        + 0.1845    · G
        − 0.1943    · L
  ```
- Nota: rangos válidos L 25–235 cm, G 10–150 cm.
- Nota: los puntos H&M = 1 pt por kg, con precisión al **primer decimal** (truncado). Bonos: +100 si se libera con éxito tras pesar, +20 por TAG.

## Notas
- No se tocan marlin ni junior.
- Capturas históricas mantienen sus puntos (enteros); las nuevas usarán decimal.
- Edge functions de PDF leen `puntos` tal cual, compatibles con `numeric`.