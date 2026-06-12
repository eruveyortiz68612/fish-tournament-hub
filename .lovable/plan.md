# Mejorar cintillo de Patrocinadores

Actualmente el componente `SponsorStrip` muestra los logos a `h-12` (48px), en escala de grises y con `opacity-60`, distribuidos estáticamente con `flex-wrap`. Se ven muy chicos y apagados, y nunca tuvo animación.

## Cambios (solo `src/components/anuncios/SponsorStrip.tsx`)

1. **Logos más grandes y visibles**
   - Subir tamaño a `h-20 md:h-24` (80–96px) y ancho máximo a `max-w-[200px]`.
   - Quitar `grayscale` y subir `opacity` base a `opacity-90` (hover 100%). Mantener `object-contain`.
   - Aumentar padding vertical del contenedor (`py-6`) y espacio entre logos.

2. **Movimiento tipo marquee (carrusel infinito horizontal)**
   - Envolver los logos en una pista que se desplaza con `animation: marquee` continua de derecha a izquierda.
   - Duplicar la lista (render dos veces) para lograr loop perfecto sin saltos.
   - Pausar en hover (`hover:[animation-play-state:paused]`) para que el usuario pueda leer/clickear.
   - Máscara con `mask-image` lineal en los bordes para fade suave a los costados.
   - Velocidad proporcional al número de logos (más logos = más lento) para que se sienta natural.

3. **Keyframes**
   - Agregar `@keyframes marquee` en `tailwind.config.ts` (extend.keyframes + animation: `marquee: "marquee 30s linear infinite"`) para reutilizar la utilidad `animate-marquee`.

4. **Accesibilidad**
   - Respetar `prefers-reduced-motion`: si está activo, desactivar la animación y volver a layout estático con `flex-wrap`.

## Sin cambios de lógica
Se mantiene el tracking de impresiones (`trackImpresion`) y clicks (`useTrackClick`), el filtro por placement `"strip"`, y el `return null` cuando no hay anuncios.

## Archivos a tocar
- `src/components/anuncios/SponsorStrip.tsx` (rediseño visual + marquee)
- `tailwind.config.ts` (keyframes/animación `marquee`)
