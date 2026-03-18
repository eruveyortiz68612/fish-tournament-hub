

## Plan: Centrar y agrandar el logo en el hero

El logo en línea 140 está alineado a la izquierda dentro de un contenedor centrado (`text-center`), pero como es un `img` con `w-auto`, no se centra automáticamente.

### Cambios en `src/pages/Index.tsx` (línea 140):

1. Agregar `mx-auto` al logo para centrarlo horizontalmente
2. Aumentar el tamaño de `h-28` a `h-40 md:h-48` para hacerlo más grande

```tsx
// Línea 140 - antes:
<img src={mastersLogo} alt="Masters del Golfo" className="h-28 w-auto mb-4 drop-shadow-lg" />

// después:
<img src={mastersLogo} alt="Masters del Golfo" className="h-40 md:h-48 w-auto mx-auto mb-4 drop-shadow-lg" />
```

