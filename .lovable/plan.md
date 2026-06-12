## Calculadora de peso y puntos de sábalo en Reglamento

Agregar una calculadora interactiva en la página `/reglamento`, justo debajo de la tarjeta "Fórmula de cálculo del peso (H&M)", para que los participantes puedan estimar el peso y los puntos exactamente con la misma fórmula y reglas que usa el juez.

### Comportamiento

Inputs:
- **Largo (L)** en cm — número, paso 0.1
- **Contorno (G)** en cm — número, paso 0.1
- **Tipo de captura**: Pesaje (H&M) / Liberación (C&R)
- **TAG** (checkbox) — +20 pts
- **Liberado tras pesaje** (checkbox, solo visible si tipo = Pesaje) — +100 pts

Cálculos en vivo (sin botón, recalcula on-change):
- Peso (kg) usando `calcPesoSabaloKg(L, G)` de `src/lib/sabaloWeight.ts`
- Peso (lb) = kg × `KG_TO_LB`
- Puntos usando `calcPuntosSabalo(tipo, pesoKg, tag, liberado)`
- Formateo de puntos con `formatPuntos(valor, "SABALO")` (1 decimal)

Validaciones / mensajes:
- Si L o G están fuera de rango (`medidasSabaloFueraDeRango`): mostrar aviso amarillo "Medidas fuera del rango válido (L 25–235 cm, G 10–150 cm). El resultado es solo referencial."
- Si falta L o G: mostrar guiones en los resultados.
- Aclaración: "Calculadora informativa. El resultado oficial lo determina el juez al validar la captura."

### Implementación técnica

- Nuevo componente `src/components/reglamento/SabaloCalculator.tsx` (client-only, usa `useState`).
- Importa helpers existentes desde `@/lib/sabaloWeight` — sin duplicar lógica.
- UI con componentes shadcn ya usados en el proyecto: `Card`, `Input`, `Label`, `Checkbox`, `RadioGroup` (o `Tabs` Pesaje/Liberación), `Alert`.
- Insertarlo en `src/pages/Reglamento.tsx` entre las líneas 292 y 294 (después de la tarjeta de la fórmula, antes del grid de Categorías/Requisitos).
- Diseño consistente: misma `Card` + `CardHeader` con ícono `Calculator` de lucide-react, tokens semánticos (sin colores hardcoded).

### Fuera de alcance
- No se modifica la lógica del módulo de jueceo ni de `sabaloWeight.ts`.
- No se guarda nada en la base de datos — es 100% cliente.
