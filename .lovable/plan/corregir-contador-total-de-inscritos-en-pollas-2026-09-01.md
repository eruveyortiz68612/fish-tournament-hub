# Corregir contador total de inscritos en Pollas

## Problema
En la página de Pollas, el encabezado muestra el total de inscritos sumando los inscritos de cada polla. Como un mismo equipo/pescador puede estar en varias pollas, se cuenta repetido: 1 equipo inscrito en 5 pollas aparece como "5" en el total.

## Diagnóstico (confirmado en código)
En `src/pages/Pollas.tsx`, líneas 617-620, el total se calcula así:

```text
participantesUnicos = suma de p.inscritos.length por cada polla
```

Los contadores **por polla** ya son correctos (muestran 1 cuando un solo equipo está inscrito a esa polla). Solo el **total del encabezado** duplica.

## Cambio propuesto
Calcular el total con valores únicos en vez de la suma:

- **Marlín** (inscritos son equipos): contar `equipoId` únicos entre todas las pollas → `new Set(pollasLeaderboards.flatMap(p => p.inscritos.map(i => i.equipoId))).size`
- **Sábalo** (inscritos son pescadores): contar `participanteId` únicos entre todas las pollas → misma lógica con `participanteId`

Con eso, 1 equipo inscrito en 5 pollas mostrará "1" en cada polla y "1" en el total del encabezado.

## Archivos afectados
- `src/pages/Pollas.tsx` (solo el cálculo del encabezado, líneas 617-620)

Sin cambios en base de datos ni en otras pantallas.

