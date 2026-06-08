## Cambio de icono de la app a logo MDG (alta calidad)

Usaré la imagen original en alta resolución que ya está en el proyecto: `public/masters-logo.png` (1920×1080). De ahí **recorto el emblema circular del lado izquierdo** (globo con peces, tortuga, plantas) y lo coloco centrado sobre fondo Midnight Blue (#183250).

El emblema solo se ve mucho mejor que el logo completo en tamaños pequeños (favicon 32px, icono iOS/Android). El logo horizontal con texto "MASTERS DEL GOLFO" se vuelve ilegible.

### Lo que voy a generar

A partir del recorte del emblema:

1. **Iconos PWA / Web** (reemplazo los archivos en `public/`):
   - `favicon.ico` (multi-size)
   - `pwa-192x192.png` (192×192)
   - `pwa-512x512.png` (512×512) — versión normal y otra **maskable** con safe area del 80% para Android
   - `apple-touch-icon.png` (180×180, sin transparencia)

2. **Iconos nativos (Capacitor)**:
   - **Android**: regenerar `android/app/src/main/res/mipmap-*/ic_launcher*.png` en todas las densidades (mdpi → xxxhdpi) y reemplazar `ic_launcher_foreground.xml` por un PNG foreground del emblema. Fondo adaptive icon = Midnight Blue (`ic_launcher_background.xml`).
   - **iOS**: reemplazar `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` (1024×1024, sin transparencia).

3. **Referencias en código**:
   - `index.html`: `<link rel="icon">` y `<link rel="apple-touch-icon">` ya apuntan a los archivos correctos.
   - `vite.config.ts`: el manifest PWA ya apunta a `/pwa-192x192.png` y `/pwa-512x512.png`.

### Cómo se genera (sin perder calidad)

Uso ImageMagick directamente sobre `public/masters-logo.png` (que ya es alta resolución):
- Recorto la región del emblema (zona izquierda con la marca circular).
- Compongo sobre cuadrado azul Midnight con padding ~10%.
- Resampleo con filtro Lanczos a cada tamaño objetivo.

No uso `imagegen` para evitar reinterpretar la marca — uso píxeles reales del logo original.

### Lo que NO cambia

- Colores de marca, fuentes, tema (`theme-color` sigue `#0a1628`).
- `public/masters-logo.png` y `public/masters-logo-color.png` se quedan intactos (los usa el header, splash, emails).
- Tras aplicar, para iOS/Android nativo necesitarás `git pull` + `npx cap sync` para que el icono entre al bundle.
