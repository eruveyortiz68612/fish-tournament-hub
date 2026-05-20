## Problema

En `/pollas` aparecen 2 problemas:

1. **Se muestran las 6 pollas activas** (Polla SABALO + 5 pollas MARLIN), aunque el torneo activo es de modalidad **SABALO**. La única que debería aparecer es "Polla".
2. **Los montos se muestran multiplicados ×100**: aparece `$400,000` y `$800,000` cuando deberían ser `$4,000` y `$8,000`. Esto es porque los valores en DB están almacenados en **centavos** (regla del proyecto: "Values are MXN, stored as cents, displayed /100"), pero `Pollas.tsx` los renderiza tal cual.

Verificado en DB:
- `pollas.monto` para "Polla" = `400000` (centavos) → debe verse `$4,000`
- `inscripcion_pollas.aporte` = `400000` por equipo → 2 equipos = `800000` centavos → debe verse `$8,000`
- La tabla `pollas` tiene columna `modalidad` (`SABALO` / `MARLIN`) y `torneos` también.

## Cambios — solo `src/pages/Pollas.tsx`

### 1. Traer la modalidad del torneo activo
En `fetchTorneoActivo`, incluir `modalidad` en el `select` y guardarla en el estado `torneoActivo`.

```ts
const [torneoActivo, setTorneoActivo] = useState<{ id: string; nombre: string; modalidad: string } | null>(null);
...
.select("id, nombre, modalidad")
```

### 2. Filtrar pollas por modalidad
En `fetchPollasLeaderboards(torneoId)`, recibir también la modalidad y agregar `.eq("modalidad", modalidad)` al query de `pollas`. Cambiar la firma a `fetchPollasLeaderboards(torneoId, modalidad)` y actualizar todas las llamadas (en `fetchTorneoActivo`, en el botón Refrescar, en el efecto de realtime/polling).

### 3. Dividir todos los montos /100 al mostrar
Crear un helper local:
```ts
const fmtMoney = (cents: number) =>
  `$${(cents / 100).toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
```

Reemplazar las 3 ocurrencias de `$${...toLocaleString()}` para montos:
- `Total Acumulado` → `fmtMoney(totalGeneral)`
- Badge de cada polla (`polla.monto`) → `fmtMoney(polla.monto)`
- "Acumulado" por polla (`polla.totalAcumulado`) → `fmtMoney(polla.totalAcumulado)`

No tocar contadores enteros (`equiposCount`, `puntos`, `capturas`, `pollas.length`).

## Fuera de alcance
- No tocar DB ni edge functions.
- No tocar otras páginas (`Leaderboard`, `Inscripcion`, etc.) — si en alguna otra pantalla también aparecen montos de pollas mal formateados se reporta aparte.
