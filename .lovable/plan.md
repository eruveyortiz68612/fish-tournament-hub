## Simplificar la calculadora de sábalo

En `src/components/reglamento/SabaloCalculator.tsx`:

- Eliminar el selector "Tipo de captura" (RadioGroup) y el estado `tipo`. La calculadora siempre opera en modo PESAJE/Medición.
- Reemplazar la etiqueta "Pesaje (H&M)" por "Medición" en la tarjeta de resultados "Tipo".
- Mantener checkboxes de **TAG (+20 pts)** y **Liberado tras pesaje (+100 pts)**.
- Los puntos se calculan siempre con `calcPuntosSabalo("PESAJE", pesoKg, tag, liberado)`.

Sin cambios en lógica de cálculo ni en `sabaloWeight.ts`.
