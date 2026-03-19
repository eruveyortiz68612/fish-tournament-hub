
Objetivo: eliminar el problema de preview “congelado” para que siempre cargue la versión actual y no la app vieja azul que sigues viendo.

Diagnóstico
- Ya confirmé que el código actual sí tiene la nueva versión:
  - `src/pages/Index.tsx` muestra “Masters del Golfo”.
  - `src/components/Layout.tsx` también usa el branding nuevo.
  - `index.html` ya tiene título y meta nuevos.
- También confirmé en navegador remoto que la app correcta sí carga: la captura muestra “Masters del Golfo” con la foto del pez.
- Con eso, el problema no es que los cambios se hayan revertido: tu preview local está atrapado en una versión cacheada.

Plan de solución
1. Desactivar PWA/cache en preview y desarrollo
- Cambiar `vite.config.ts` para que `VitePWA(...)` solo se active en producción publicada.
- Mantener PWA si la quieres para la app final, pero evitarla en preview/dev, que es donde está causando confusión.

2. Agregar limpieza automática de service workers viejos
- En `src/main.tsx` agregar una rutina que, cuando estemos en preview/dev:
  - desregistre service workers existentes
  - limpie `caches` del navegador
- Esto evita que una versión vieja siga controlando el preview aunque el hard refresh no funcione.

3. Corregir metadatos PWA para evitar inconsistencias
- Alinear `manifest`, `short_name`, descripción e íconos con “Masters del Golfo”.
- Esto no corrige por sí solo el bug, pero evita que el navegador conserve identidad vieja de la app.

4. Agregar una marca visible de versión en preview
- Mostrar una pequeña etiqueta tipo “Preview build actual” o timestamp/hash en modo preview.
- Así podrás validar inmediatamente si estás viendo el build nuevo o uno cacheado.

5. Validación final
- Verificar que preview y publicado muestren el mismo home actualizado.
- Confirmar que al refrescar ya no reaparece la pantalla azul anterior.

Archivos a tocar
- `vite.config.ts`
- `src/main.tsx`
- opcionalmente `index.html` si ajustamos más metadatos visibles

Resultado esperado
- El preview dejará de reutilizar la versión vieja.
- Los cambios recientes se verán sin depender de Ctrl+F5 / hard reset.
- Tendrás una forma clara de saber si estás viendo el build correcto.

Detalles técnicos
- Hoy `VitePWA` está activo siempre, incluso fuera de producción.
- En un entorno de preview eso puede dejar service workers y caches persistentes.
- Como el navegador remoto sí muestra la versión nueva, el backend/build está bien; el problema es cache del lado cliente en tu preview.
