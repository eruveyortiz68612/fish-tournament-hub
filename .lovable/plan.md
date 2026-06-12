## Causa del problema

En la pestaña de Jueceo (`src/pages/Jueceo.tsx`, líneas ~174-203) las capturas se agrupan **únicamente por `participante_id`**. Cuando `participante_id` es `null` (como ocurre con las dos capturas actuales: la de Alberto Navarro y la de Eruvey Ortiz), ambas caen en la misma llave `"sin-participante"`, se suman (185.0 + 185.2 = 370.2 pts) y el encabezado toma el `equipo_id` de la primera captura del grupo, mostrando todo como si fuera de "Sábalo - Alberto Navarro kloss".

Verificado en BD: las dos capturas tienen `equipo_id` distintos y correctos (Eruvey y Alberto), pero `participante_id = NULL`.

## Cambio propuesto

Archivo: `src/pages/Jueceo.tsx` (función `renderTab`, ~líneas 174-203).

1. Cambiar la llave de agrupación para que cuando no haya `participante_id` se use el `equipo_id`, evitando que capturas de equipos distintos se fusionen:

   ```ts
   const key = c.participante_id
     ? `part:${c.participante_id}`
     : `equipo:${c.equipo_id || "sin-equipo"}`;
   ```

2. Guardar también `equipoId` directo en el grupo (en lugar de leerlo del primer elemento al final), para que el título use siempre el equipo correcto del grupo.

3. Ajustar el subtítulo: si no hay participante, mostrar "Sin participante asignado" como hoy; el título principal pasa a ser el nombre del equipo (que ya es el comportamiento de fallback actual).

## Resultado esperado

- La captura de Eruvey Ortiz aparecerá en su propio grupo "Sábalo - Eruvey Ortiz" con sus 185.2 pts.
- La captura de Alberto Navarro quedará sola en su grupo con 185.0 pts.
- Cuando un mismo participante tenga varias capturas se siguen sumando como hoy.

No se modifica lógica de cálculo de puntos, ni el dialog de leaderboard, ni la base de datos.
