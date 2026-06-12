## Causa

La captura de Eruvey (cafa5647…) muestra **0.0 pts** porque al despublicarla (`LeaderboardPreview.tsx` línea 186) y al rechazar capturas en revisión (`CapturaReview.tsx` línea 171) el código sobreescribe `puntos: 0`. Eso pierde el valor calculado original y deja la pestaña "Reportadas/Rechazadas" mostrando 0 pts, sin información útil para el juez.

## Cambio propuesto

Conservar los puntos calculados aunque la captura no esté publicada. El leaderboard público sigue filtrando por `estado = 'PUBLICADO'`, así que mostrar los puntos en otras pestañas no afecta el ranking.

1. **`src/components/jueceo/LeaderboardPreview.tsx`** (función `despublicar`, ~línea 186):
   - Eliminar `puntos: 0` del update. Solo cambiar `estado: 'REPORTADO'` y limpiar `comentario_juez`.

2. **`src/components/jueceo/CapturaReview.tsx`** (~línea 171):
   - En vez de `puntos: data.estado === "PUBLICADO" ? data.puntos : 0`, guardar siempre `data.puntos` (que es el valor calculado o ajustado por el juez), tanto en aprobación como en rechazo.

3. **Restaurar puntos en BD** para capturas ya reportadas que quedaron en 0: recalcular `puntos` para todas las capturas de torneos SABALO con `estado IN ('REPORTADO','RECHAZADO')` y `peso_kg IS NOT NULL` usando la misma fórmula vigente:
   ```sql
   UPDATE public.capturas
   SET puntos = GREATEST(0, FLOOR(peso_kg * 10) / 10.0)
                + CASE WHEN liberado THEN 100 ELSE 0 END
                + CASE WHEN tag THEN 20 ELSE 0 END
   WHERE tipo = 'PESAJE'
     AND peso_kg IS NOT NULL
     AND estado IN ('REPORTADO','RECHAZADO')
     AND torneo_id IN (SELECT id FROM public.torneos WHERE modalidad = 'SABALO');
   ```
   Esto pondrá la captura de Eruvey en **185.2 pts** en la pestaña Reportadas, sin sumarla al leaderboard.

## Resultado

- La fila reportada de Eruvey mostrará 185.2 pts en lugar de 0.
- El leaderboard público no cambia (sigue filtrando por PUBLICADO).
- Futuras capturas reportadas/rechazadas conservan sus puntos calculados.
