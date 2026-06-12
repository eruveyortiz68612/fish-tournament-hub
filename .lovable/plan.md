## Objetivo

Cuando la modalidad del torneo es **Sábalo**, los puntos deben mostrarse con **1 decimal** (ej. `185.3 pts`) en todas las vistas donde aparecen totales o puntos por captura. En Marlín/Junior se siguen mostrando como enteros.

## Cambios

### 1. Helper de formato — `src/lib/sabaloWeight.ts`

Agregar utilitario reutilizable:

```ts
export function formatPuntos(valor: number | null | undefined, modalidad?: string | null): string {
  const n = Number(valor) || 0;
  return modalidad === 'SABALO' ? n.toFixed(1) : String(Math.round(n));
}
```

### 2. `src/pages/Jueceo.tsx` (vista de la captura del screenshot)

Obtener la modalidad del torneo seleccionado y reemplazar las 4 ocurrencias de `{... pts}`:
- Línea 218: badge "185 PTS" del acordeón → `formatPuntos(g.totalPuntos, modalidad)`
- Línea 250: puntos por captura en la tabla → `formatPuntos(captura.puntos, modalidad)`
- Línea 323: puntos en otra vista → idem
- Línea 560: detalle de captura seleccionada → idem

### 3. `src/pages/Leaderboard.tsx`

Ya tiene `currentTorneoObj?.modalidad`. Aplicar `formatPuntos(..., currentTorneoObj?.modalidad)` en:
- Podium dinámico (línea 541)
- Top 3 fijo (líneas 576, 601, 626)
- Lista de equipos (línea 694)

### 4. `src/components/leaderboard/EquipoCapturasDialog.tsx`

Recibir/leer `modalidad` del equipo o torneo (ya hay flag `isSabalo` detectado por presencia de `peso_kg`/`largo_cm` en línea 180; usar esa misma lógica a nivel del total del equipo, o pasar `modalidad` por prop desde Leaderboard):
- Línea 154: "Puntos acumulados: 185" → con decimal si Sábalo
- Línea 256: puntos por captura → ya hay `isSabalo` por fila; usarlo para `toFixed(1)`

Opción más limpia: añadir prop `modalidad?: string` al dialog y pasarlo desde Leaderboard cuando se abre.

## Fuera de alcance

- No cambia ningún cálculo, BD ni lógica de orden. Solo presentación.
- No toca Reglamento, CapturaReview ni `sabaloWeight.ts` (ya truncan a 1 decimal).
