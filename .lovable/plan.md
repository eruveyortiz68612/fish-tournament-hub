
## Objetivo
Reemplazar el PDF del reglamento Marlín 2026 y ajustar la app a las nuevas reglas: nueva puntuación C&R, categoría Marlín Azul por mayor peso (sin bonos), pollas reorganizadas y todo el pesaje expresado en **kg**.

## Cambios de reglas (PDF 2026 vs. app actual)

| Área | Actual | Nuevo 2026 |
|---|---|---|
| C&R Marlín | Marlín Azul 300 · **Marlín Blanco 100** · TAG **+20** | Marlín Azul 300 · **Pez Vela 100** · TAG **+10** |
| Pesaje Marlín Azul | 1 pt/lb + **+800 si ≥350 lb** + **+500 si ≥99" y <350 lb**, **-100 si <99"** | Solo talla mínima 99". Ganan los 3 primeros por **MAYOR PESO** (sin puntos ni bonos). |
| Unidad de peso | lb (libras) | **kg (kilos)** en toda la UI de Marlín (captura, listados, leaderboard, pollas) |
| Pollas Marlín Azul | "Billfish Mini / Media / Mamastrosa" (por puntos) | **Mini / Media / Master / Mamastrosa** — ganador por **mayor peso**. Mamastrosa requiere Mini + Media + Master. |
| Polla Especies Varias | "Atún Aleta Amarilla" + "Especies Varias" | Solo **Especies Varias (Atún · Dorado · Wahoo)** — mayor peso, sin peso mínimo, no acumulable. Atún AA se **desactiva**. |
| Desempates C&R | No definidos | 1er Marlín Azul liberado → 1er Pez Vela → 1er Marlín Azul con TAG → 1er Pez Vela con TAG |
| Desempates pollas peso | No definidos | Gana quien presentó primero el ejemplar en báscula |
| Repayment | No documentado | Si la polla queda desierta, comité retiene **10%** y devuelve **90%** a los inscritos |

## Plan de implementación

### 1. Reemplazar PDF
- Copiar el PDF subido a `public/docs/reglamento-marlin-2026.pdf` (ruta que ya usa `Reglamento.tsx`).

### 2. `src/pages/Reglamento.tsx` — tab Marlín
- Reescribir "Puntuación Marlín":
  - **Liberación (C&R)**: Marlín Azul 300 · Pez Vela 100 · TAG +10.
  - **Pesaje (Categoría Marlín Azul)**: talla mínima 99"; premia por **mayor peso en kg**; quitar cards de 1 pt/lb, +800, +500 y la penalización -100.
- Añadir tarjeta **"Pollas y premiación"**: Mini / Media / Master / Mamastrosa (mayor peso), Especies Varias (Atún/Dorado/Wahoo, mayor peso), C&R (por puntos). Reparto 50/30/20 sobre 90%. Si queda desierta: 90% se reintegra a los inscritos, comité retiene 10%.
- Añadir tarjeta **"Criterios de desempate"** (C&R y pollas por peso).

### 3. Puntuación en jueceo (C&R)
- `src/components/jueceo/CapturaReview.tsx` (~L77-94): sustituir "marlin blanco" por **"pez vela" = 100**; TAG **+20 → +10**.
- `src/components/jueceo/CapturaManualDialog.tsx` (~L62-71): mismos cambios.
- Bloque PESAJE Marlín (`CapturaReview.tsx` ~L96-117): **eliminar** bonos +800/+500 y penalización -100. En pesaje Marlín ya no se calculan "puntos" (el orden se decide por peso); guardar `puntos = 0` y confiar en `peso_kg` para ranking.

### 4. Captura Marlín — pesaje en kg
- Donde hoy se captura `peso_lb` para Marlín (revisar `RegistrarCaptura.tsx` y `CapturaManualDialog.tsx`), cambiar el input a **kg** y persistir en `peso_kg` (columna que ya existe). La talla mínima 99" (longitud) se conserva.
- Listar como especies válidas:
  - C&R Marlín: **Marlín Azul, Pez Vela** (quitar Marlín Blanco).
  - Pesaje Marlín: **Marlín Azul** (con validación talla ≥ 99").
  - Polla Especies Varias: **Atún, Dorado, Wahoo**.

### 5. Leaderboard — categoría por peso
- `src/pages/Leaderboard.tsx`: en modalidad MARLIN, la vista de categoría Marlín Azul se ordena por **mayor `peso_kg` del mejor ejemplar del equipo** (no por suma de puntos). Un equipo puede tomar varios lugares.
- La vista C&R sigue por suma de puntos (Azul + Pez Vela + TAGs).
- Aplicar desempates de la sección de reglas cuando haya empate.
- Mostrar pesos en **kg** en todas las cards y diálogos de Marlín.

### 6. Pollas — `src/pages/Pollas.tsx` y datos
- Ranking:
  - Mini / Media / Master / Mamastrosa: mayor `peso_kg` del mejor Marlín Azul del equipo.
  - Especies Varias: mayor `peso_kg` de cualquier Atún / Dorado / Wahoo (no acumulable).
- Mamastrosa: mantener bloqueo si el equipo no está inscrito en Mini + Media + Master.
- Mostrar reparto 50/30/20 sobre 90% y nota de repayment 10%.

### 7. Migración de datos
- **Migración SQL** (aprobación requerida):
  - Renombrar: "Billfish Mini" → "Marlín Azul Mini", "Billfish Media" → "Marlín Azul Media", "Billfish Mamastrosa" → "Marlín Azul Mamastrosa".
  - Insertar polla **"Marlín Azul Master"** con `monto = 0` (definir precio después).
  - Ajustar `requiere_id` de Mamastrosa (o dejar la lógica de prerequisito en app si es multi-polla).
  - Desactivar "Atún Aleta Amarilla" (`activa = false`).
- **Recálculo de capturas Marlín** con las nuevas reglas (no hay capturas reales en este momento; se ejecuta por si existiera alguna de prueba).

## Fuera de alcance
- Fechas del torneo: **se dejan genéricas**, se editan por el admin al dar de alta el torneo.
- Precios/checkout de las pollas: no se tocan (Master queda en 0 hasta que definas el monto).
- Flujo de subida de video oficial C&R (solo se documenta en PDF).

## Detalles técnicos

Archivos a tocar:
- `public/docs/reglamento-marlin-2026.pdf` (reemplazo)
- `src/pages/Reglamento.tsx` (tab Marlín + tarjetas nuevas)
- `src/components/jueceo/CapturaReview.tsx` (puntos C&R + quitar bonos pesaje)
- `src/components/jueceo/CapturaManualDialog.tsx` (puntos C&R + input kg)
- `src/pages/RegistrarCaptura.tsx` (especies + input kg)
- `src/pages/Leaderboard.tsx` (orden categoría por peso, formato kg, desempates)
- `src/pages/Pollas.tsx` (rankings por peso, Especies Varias única, formato kg)
- Migración SQL (rename pollas + insert Master + desactivar Atún AA)
- UPDATE de `capturas` del torneo Marlín para recalcular `puntos`
