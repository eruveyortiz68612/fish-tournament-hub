# Arreglar "0 equipos" en Liberaciones sin video

## Causa (revisada en los datos)

Hay dos torneos marcados como activos: "Torneo MDG Marlin Azul" y "Torneo MDG Rey de Plata 2026". El conteo nuevo de equipos tomaba cualquiera de los dos y agarró Rey de Plata, que no tiene capturas. Por eso salía "0 de 0". El resto de la tarjeta (12 de 72, 8 rechazadas) sí usa Marlin Azul.

## Cambio

El conteo de equipos va a usar el mismo torneo que el resto del panel (Marlin Azul). Debe mostrar: "Las 8 rechazadas sin video son de 6 equipos distintos".

## Detalle técnico

- `AppMonitorPanel.tsx`: quitar la consulta a `torneos` y usar `kpiRes.data.torneo_id` para filtrar `capturas`.
