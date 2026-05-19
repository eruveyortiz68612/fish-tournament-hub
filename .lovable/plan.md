## Plan: Reescribir fila Hook & Measure en el tab Sábalo

El reglamento Rey de Plata 2026 no incluye una fórmula explícita; remite a la **tabla oficial de peso del paper "Fisheries Research" (ISSN 0165‑7836)**: el sábalo se mide en la lancha juez y se calcula su peso según esa tabla, otorgándose **1 punto por cada kilogramo calculado**.

### Cambio en `src/pages/Reglamento.tsx`

Reemplazar la fila simple actual de H&M en la "Tabla de Puntuación" del tab Sábalo por un bloque con descripción multilínea, manteniendo el mismo estilo visual de las demás filas:

```tsx
<div className="flex justify-between items-start gap-3 py-3 border-b">
  <div>
    <p className="font-medium">Hook & Measure (H&amp;M)</p>
    <p className="text-xs text-muted-foreground mt-1">
      El sábalo se pasa a la lancha juez para ser medido; el peso se
      calcula según la tabla oficial del paper{" "}
      <em>Fisheries Research</em> (ISSN 0165‑7836).
    </p>
  </div>
  <Badge variant="outline" className="shrink-0">1 pto por kg</Badge>
</div>
```

Las filas de C&R y TAG se ajustan al mismo patrón (`items-start`) para alineación consistente. Sin cambios en otras secciones, DB ni edge functions.
