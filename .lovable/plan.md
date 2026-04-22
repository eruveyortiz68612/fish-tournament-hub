

# Agregar link de "Permiso de pesca" en el hero del Leaderboard

## Qué cambia

En `src/pages/Leaderboard.tsx`, agregar un botón extra en la sección hero (donde ya están los botones existentes) que enlace al trámite de permiso de pesca de CONAPESCA, abriendo en pestaña nueva.

## Detalles

- **URL**: la misma que ya está dada de alta en la sección "Antes de inscribirte" del home (`src/pages/Index.tsx`) — se reutiliza para mantener consistencia.
- **Texto del botón**: "Permiso de Pesca"
- **Ícono**: `FileText` (lucide-react), igual al estilo de los otros botones del hero.
- **Comportamiento**: `target="_blank"` + `rel="noopener noreferrer"` para abrir en pestaña/navegador externo sin riesgos de seguridad.
- **Estilo**: mismo `variant="outline"` con fondo translúcido que usan los demás botones del hero del Leaderboard, para que se vea integrado.

## Archivo que se toca

| Archivo | Cambio |
|---|---|
| `src/pages/Leaderboard.tsx` | Agregar `<Button>` con link externo a CONAPESCA dentro del grupo de botones del hero |

## Lo que NO cambia

- Home (`Index.tsx`) sigue igual — la tarjeta "Antes de inscribirte" ya existe ahí.
- No se toca lógica de leaderboard, datos ni queries.
- No se agregan dependencias.

