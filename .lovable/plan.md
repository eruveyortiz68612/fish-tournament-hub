## Recalcular puntos de capturas sábalo afectadas por el bug

Tres capturas PESAJE de sábalo tienen los puntos truncados a entero (efecto del `parseInt` ya corregido). Voy a actualizar el campo `puntos` aplicando la fórmula oficial: `floor(peso_kg * 10) / 10 + (liberado ? 100 : 0) + (tag ? 20 : 0)`.

### Cambios

| Captura | Peso (kg) | TAG | Liberado | Puntos actuales | Puntos correctos |
|---|---|---|---|---|---|
| e730a950… (Agustin, L250/G90) | 101.465 | sí | sí | 221.0 | **221.4** |
| 68df677c… (L211/G79) | 65.749 | sí | sí | 185.0 | **185.7** |
| cafa5647… (L210/G79) | 65.275 | sí | sí | 185.0 | **185.2** |

No se tocan:
- Las 7 liberaciones publicadas con 50 pts (decisión del usuario).
- Las 2 rechazadas.

### Técnico

`UPDATE public.capturas SET puntos = ... WHERE id IN (...)` mediante el insert tool (solo data, no schema).
