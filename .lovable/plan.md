

## Problema

En el modal de detalle de un equipo JUNIOR, la sección titulada **"Participantes"** lista a TODOS los registros de `participantes`, incluyendo al **Adulto Responsable** (ej: tu screenshot muestra "Aureo Lara Valerio - Adulto Responsable" junto al hijo).

El conteo principal y la lista de la tabla principal ya excluyen al responsable correctamente vía `getDisplayCount` / `getDisplayNombre`, pero el modal no aplica el mismo filtro.

## Cambio a realizar

Archivo: `src/pages/Equipos.tsx` — sección "Participantes" del modal (líneas 593-628).

### Lógica nueva
1. Detectar si el equipo abierto es JUNIOR (reusar `isEquipoJunior(selectedEquipo.id)`).
2. Si es JUNIOR → filtrar `participantes` para incluir solo `es_responsable === false`.
3. Si NO es JUNIOR (MARLIN/SABALO) → mantener comportamiento actual (mostrar todos los integrantes del equipo, ya que no existe rol "responsable" separado).
4. El título y el contador usan la lista filtrada: `Participantes (N)` donde N = solo participantes reales.

### Resultado esperado en el screenshot
- Antes: `Participantes (2)` → Julio Francisco Lara Reyes + Aureo Lara Valerio (Adulto Responsable)
- Después: `Participantes (1)` → solo Julio Francisco Lara Reyes

El Adulto Responsable seguirá visible en la sección superior del modal ("Adulto Responsable: Aureo Lara Valerio"), por lo que no se pierde información — solo deja de duplicarse.

## Detalles técnicos

```tsx
// Reemplazar bloque líneas 593-628
{(() => {
  const allParts = selectedEquipo.participantes || [];
  const isJunior = isEquipoJunior(selectedEquipo.id);
  const visibles = isJunior 
    ? allParts.filter((p: any) => !p.es_responsable) 
    : allParts;
  
  if (visibles.length === 0) return null;
  
  return (
    <>
      <Separator />
      <div>
        <h4>Participantes ({visibles.length})</h4>
        <Table>... map sobre `visibles` ...</Table>
      </div>
    </>
  );
})()}
```

## Fuera de alcance

- No se modifica la BD ni el modelo de datos.
- No se modifican equipos MARLIN/SABALO (siguen viendo a todos sus integrantes).
- No se modifica la lista principal (ya estaba correcta).

