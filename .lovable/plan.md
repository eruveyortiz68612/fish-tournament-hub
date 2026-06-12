## Problema

En el diálogo de "Captura aprobada" (Jueceo, `src/pages/Jueceo.tsx` ~líneas 538-556), cuando la modalidad es **Sábalo** se muestra `Peso: 144 lb` y `Longitud: "` (vacíos/incorrectos) porque siempre se renderiza `peso_lb` / `longitud_in`, pero las capturas de sábalo guardan `peso_kg`, `largo_cm` y `contorno_cm`.

## Cambio

En `src/pages/Jueceo.tsx`, dentro del diálogo de capturas aprobadas (líneas ~539-556):

1. Detectar modalidad sábalo del torneo: `const isSabalo = getTorneo(selectedCaptura.torneo_id)?.modalidad === 'SABALO';`
2. Si **es sábalo**, mostrar:
   - **Peso**: `${Math.floor(Number(selectedCaptura.peso_kg))} kg` (o `-` si null)
   - **Largo / Contorno**: `L ${largo_cm} cm / C ${contorno_cm} cm`
   - Si `selectedCaptura.liberado`: badge "Liberado con éxito (+100 pts)"
3. Si **no es sábalo**, mantener el render actual (`peso_lb` lb, `longitud_in`").

Mismo patrón que ya usa `CapturaReview.tsx` (líneas 197-228) para mantener consistencia visual.

## Fuera de alcance

- No se cambia el diálogo de revisión pendiente (`CapturaReview` ya muestra correctamente las medidas de sábalo).
- No se cambia lógica de cálculo ni BD.
