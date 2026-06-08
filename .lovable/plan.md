## Cambios en `/pollas`

### 1. Bolsa total vs bolsa a repartir

En cada tarjeta de polla mostrar **dos cifras**:

- **Bolsa total**: suma de aportes (lo que hoy llamamos "Total Acumulado").
- **Bolsa a repartir**: `bolsa_total × 0.9` (se descuenta el 10% de comisión por manejo, según reglamento).

Se añade una nota pequeña: "Incluye descuento del 10% por comisión de manejo".

También en el resumen superior ("Total Acumulado") se mostrarán ambas cifras: total y a repartir.

### 2. Lista de inscritos por polla

Hoy las tarjetas solo muestran a quienes ya tienen capturas (ranking). Se añadirá una sección **"Inscritos en esta polla"** con todos los participantes/equipos que pagaron la polla, hayan capturado o no.

- **Modalidad MARLIN (y otras por equipo)**: lista de equipos inscritos (nombre + capitán + logo). Los que ya están en el ranking siguen apareciendo arriba; abajo se listan también los inscritos sin capturas, marcados como "Sin capturas aún".
- **Modalidad SÁBALO (por pescador)**: lista de pescadores inscritos. Como en Sábalo cada equipo paga la polla pero compiten los pescadores del equipo, la lista mostrará los pescadores de los equipos inscritos, agrupados por equipo. Cada pescador aparece con su nombre y equipo; si ya tiene capturas, también se marca su estado.

La lista se mostrará dentro de cada tarjeta de polla en una sección colapsable/scrollable para no romper el diseño actual.

### 3. Sábalo: recálculo de bolsas día 1 / día 2

Actualmente la bolsa de cada día se calcula como `totalAcumulado × 0.5`. Pasa a calcularse sobre la **bolsa a repartir** (después del 10%):

- Día 1: `(totalAcumulado × 0.9) × 0.5`
- Día 2: el resto de la bolsa a repartir.
- Si día 1 queda desierto, toda la bolsa a repartir pasa al día 2.
- El reintegro por polla desierta sigue siendo `(totalAcumulado × 0.9) / inscritos` (ya estaba así).

### 4. Header

Debajo del título, cuando sea Sábalo, el texto pasa de:
> "Bolsa repartida 50% día 1 / 50% día 2"

a:
> "Bolsa a repartir (90% de la bolsa total) — 50% día 1 / 50% día 2. El 10% restante es comisión de manejo."

---

## Archivos afectados

- `src/pages/Pollas.tsx` — único archivo a editar. Cambios:
  - Añadir `bolsaRepartir` calculado en `PollaLeaderboard` y `SabaloPollaLeaderboard`.
  - Añadir `inscritos: { equipoId, nombre, capitan, logo_url }[]` en MARLIN y `inscritos: { participanteId, nombre, equipoNombre }[]` en SÁBALO.
  - Para SÁBALO: cargar todos los participantes de equipos inscritos (ya se cargan) y exponerlos como lista de inscritos.
  - Ajustar `dia1Bolsa` / `dia2Bolsa` para usar `bolsaRepartir` en vez de `totalAcumulado`.
  - Añadir bloque visual de "Bolsa total / Bolsa a repartir" y la nueva sección de inscritos en las tarjetas.

## Lo que NO cambia

- Reglas de acceso a `/pollas`.
- Lógica de capturas, especies, días desiertos, reintegro por desierto.
- Otras pantallas (Leaderboard, Finanzas, etc.) — el 10% de comisión solo se refleja visualmente en `/pollas`, no se mueve dinero ni se crea un asiento contable nuevo.
