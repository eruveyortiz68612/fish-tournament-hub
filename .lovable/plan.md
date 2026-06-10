## Plan — Contador regresivo al cierre de báscula en Leaderboard

### Datos (del reglamento Rey de Plata 2026 / Sábalo)

Horario oficial en Veracruz (CST, UTC−6, sin horario de verano):

- **Viernes 12 jun (Día 1):** cañas arriba 6:00 pm, **cierre de embarcación juez 7:00 pm**.
- **Sábado 13 jun (Día 2):** cañas arriba 5:00 pm, **cierre de embarcación juez 6:00 pm**.

El "cierre de báscula" se toma como el **cierre de la embarcación juez** (la última hora hasta la que se aceptan capturas oficiales).

### Componente
Nuevo `src/components/leaderboard/CierreBasculaCountdown.tsx`:

- Recibe el torneo seleccionado (con `modalidad`, `fecha_inicio`, `fecha_fin`).
- Solo se muestra para torneos **SÁBALO** que no estén finalizados/cerrados.
- Calcula las dos fechas/hora de cierre en zona horaria de Veracruz:
  - Día 1: `fecha_inicio` 19:00 (UTC −6 → 01:00 UTC del día siguiente).
  - Día 2: `fecha_fin` 18:00 (UTC −6 → 00:00 UTC del día siguiente).
- Elige el próximo cierre futuro (Día 1 si todavía no pasa; si pasó, Día 2; si pasó Día 2, oculta el contador o muestra "Báscula cerrada").
- Tick cada segundo y render grande con días / horas / minutos / segundos en estilo "stat hero" usando tokens del design system (sin colores ad-hoc).
- Etiqueta dinámica: "Cierre de báscula — Día 1 (12 jun, 7:00 pm)" / "Día 2 (13 jun, 6:00 pm)".
- Cuando faltan ≤30 min, resalta el contador con `text-destructive` y un pequeño "¡última hora!".

### Integración
En `src/pages/Leaderboard.tsx`, justo arriba del podio (después del banner de pendientes), montar `<CierreBasculaCountdown torneo={currentTorneo} />`.

### Extensible (para futuros torneos)
Una pequeña tabla local en el componente con horarios por modalidad:
- `SABALO`: día 1 19:00, día 2 18:00.
- Otros (MARLIN/JUNIOR): por ahora sin contador (no mostrar). Si más adelante se necesita, se agrega su entrada o se conecta a un campo de BD.

### Fuera de alcance
- No se toca la BD.
- No se cambia validación ni la lógica de capturas.