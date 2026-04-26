Plan para corregir la galería de Marketing:

1. Corregir la generación de URLs firmadas
   - El backend de archivos devuelve `signedURL` como ruta relativa (`/object/sign/...`), pero el componente está esperando `signedUrl` absoluto.
   - Ajustaré `getSignedUrl()` para aceptar ambos formatos (`signedUrl` y `signedURL`) y convertir rutas relativas en URL completa antes de ponerlas en `<img>` o `<video>`.

2. Hacer la galería más robusta en celular
   - Si una imagen o video no carga, mostrar un estado claro de error en lugar de quedarse con spinner infinito.
   - Agregar `onError` en imágenes y videos para marcar archivos fallidos.
   - Mantener el botón de descarga/copia solo cuando sí exista una URL válida.

3. Mejorar thumbnails de videos
   - Evitar que los videos `.mov` se queden cargando indefinidamente como miniatura, especialmente en iPhone/Safari.
   - Mostrar un placeholder de video con botón/ícono si el navegador no puede pintar el primer frame, y abrir el video completo en lightbox cuando el usuario lo toque.

4. Mantener lo ya corregido de Junior
   - No cambiaré la relación captura-participante-video ni el buscador por participante.
   - Solo tocaré la parte de carga/visualización de archivos en `src/components/marketing/MediaGallery.tsx`.

Detalles técnicos:
- Archivo principal: `src/components/marketing/MediaGallery.tsx`.
- Causa probable encontrada: las llamadas para firmar archivos responden 200, pero la respuesta usa `signedURL` y viene como ruta relativa; si se asigna directo al `src`, el navegador intenta cargarlo contra el dominio de la app en vez del dominio del storage.
- También hay muchos videos `.mov`; Safari/iPhone puede tardar o fallar al generar la miniatura, por eso conviene usar fallback visual.