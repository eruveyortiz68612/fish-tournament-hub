

# Plan: Aplicar Manual de Marca al Frontend

## Identidad Visual del Manual

Del manual de marca se extraen:

- **Midnight Blue**: `#183250` (HSL ~210 53% 21%) — color principal
- **Soft Cream**: `#F1CE81` (HSL ~40 82% 73%) — color secundario/acento
- **Tipografía primaria**: Playfair Display SC (títulos, marca)
- **Tipografía secundaria**: Lato (cuerpo, UI)

## Cambios por Archivo

### `index.html`
- Agregar Google Fonts: Playfair Display SC y Lato

### `src/index.css`
- Actualizar variables CSS `:root` para reflejar la paleta Midnight Blue + Soft Cream:
  - `--primary`: azul midnight `210 53% 21%`
  - `--primary-glow`: versión más clara del midnight
  - `--secondary`: soft cream `40 82% 73%`
  - `--secondary-foreground`: texto oscuro sobre cream
  - `--accent`, `--warning`: derivados del soft cream
  - `--ring`, gradientes: actualizados a la nueva paleta
- Actualizar modo oscuro con los mismos tonos base
- Agregar font-family base: `'Lato', sans-serif` para body
- Agregar clase utilitaria para Playfair Display SC en headings

### `tailwind.config.ts`
- Agregar `fontFamily` extend con `heading: ['Playfair Display SC']` y `body: ['Lato']`

### `src/components/Layout.tsx`
- Aplicar `font-heading` al nombre de la app "Torneos Pesca"
- Ajustar gradientes del header para usar la nueva paleta midnight/cream

### `src/pages/Index.tsx`
- Hero section: gradiente midnight blue, botones con acento cream
- Headings con `font-heading` (Playfair Display SC)
- Ajustar badges y cards a la paleta cream/midnight

## Archivos Afectados

| Archivo | Cambio |
|---------|--------|
| `index.html` | Google Fonts Playfair Display SC + Lato |
| `src/index.css` | Paleta CSS Midnight Blue + Soft Cream, font base |
| `tailwind.config.ts` | Font families heading/body |
| `src/components/Layout.tsx` | Tipografía marca en header, gradientes |
| `src/pages/Index.tsx` | Hero y secciones con nueva paleta y tipografía |

