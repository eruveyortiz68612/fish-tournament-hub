## Objetivo

En la modalidad **Sábalo**, cuando una captura se midió y pesó (PESAJE) y además se liberó con éxito, debe sumarse el bono de **+100 puntos** del release. Hoy PESAJE y LIBERACION son excluyentes, así que ese bono no se está aplicando.

## Cambios

### 1. Lógica de puntos (`src/lib/sabaloWeight.ts`)
Extender `calcPuntosSabalo` para aceptar un parámetro `liberado: boolean` adicional. Regla nueva (solo Sábalo):

- **PESAJE puro:** `floor(peso_kg)` + (tag ? 20 : 0)
- **PESAJE + liberado:** `floor(peso_kg)` + **100** + (tag ? 20 : 0)
- **LIBERACION** (sin pesaje): 100 + (tag ? 20 : 0) — igual que hoy

No se cambia la firma del campo `tipo` en BD; el "liberado con éxito" se modela como una bandera adicional para PESAJE.

### 2. Persistencia
Reutilizar la columna existente `capturas.tag` NO sería correcto (tag = marca TAG física del pez). Se agrega columna nueva:

- `capturas.liberado boolean not null default false`

Migración aditiva, sin tocar datos existentes.

### 3. Hoja de captura — Captura Manual (Juez)
Archivo: `src/components/jueceo/CapturaManualDialog.tsx`

- Cuando `isSabalo && tipo === "PESAJE"`, mostrar un checkbox **"Liberado con éxito (+100 pts)"**.
- Incluir `liberado` en el `formData`, pasarlo a `calcPuntosSabalo` para el preview de puntos, y guardarlo en `insertPayload.liberado`.

### 4. Hoja de captura — Reporte del equipo
Archivo: `src/pages/RegistrarCaptura.tsx`

- En Sábalo, cuando el tipo sea PESAJE, mostrar el mismo checkbox "Liberado con éxito (+100 pts)".
- Persistir `liberado` al insertar la captura.

### 5. Review del juez y leaderboard
Archivos: `src/components/jueceo/CapturaReview.tsx`, `src/pages/Leaderboard.tsx`, `src/components/leaderboard/EquipoCapturasDialog.tsx`

- Pasar `captura.liberado` a `calcPuntosSabalo` para recálculos.
- En la vista de detalle de captura Sábalo, mostrar una etiqueta "Liberado con éxito" cuando aplique.
- No cambia el orden ni el criterio de desempate (hora_captura sigue igual).

## Detalles técnicos

```ts
// sabaloWeight.ts
export function calcPuntosSabalo(
  tipo: "PESAJE" | "LIBERACION",
  pesoKg: number,
  tag: boolean,
  liberado: boolean = false,
): number {
  let puntos = 0;
  if (tipo === "LIBERACION") {
    puntos = 100;
  } else {
    puntos = Math.max(0, Math.floor(Number(pesoKg) || 0));
    if (liberado) puntos += 100;   // bono release tras pesaje
  }
  if (tag) puntos += 20;
  return puntos;
}
```

```sql
-- migración
ALTER TABLE public.capturas
  ADD COLUMN IF NOT EXISTS liberado boolean NOT NULL DEFAULT false;
```

## Fuera de alcance
- Lógica MARLIN/JUNIOR (no se toca).
- No se cambia tipografía ni layout del formulario, solo se añade el checkbox.
