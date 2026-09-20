# Recuperar las aplicaciones instaladas que quedaron en una versión anterior

## Qué está pasando

La aplicación fue agregada a la pantalla de inicio desde Chrome o Safari. La liga de emergencia sí limpia la pestaña del navegador, pero una ventana instalada que ya estaba abierta puede conservar en memoria la versión anterior y su mecanismo antiguo de actualización. Por eso la limpieza funciona en el navegador, pero al regresar al icono instalado reaparece el problema.

## Qué se va a hacer

1. **Publicación de recuperación**
   - Mantener el icono instalado y el acceso normal desde el teléfono.
   - Reemplazar temporalmente el actualizador anterior por uno de limpieza que, al recibir esta publicación, elimine únicamente las copias guardadas de Masters del Golfo, cierre el actualizador viejo y vuelva a abrir todas las ventanas de la app desde internet.
   - No borrar sesiones, capturas pendientes ni información de otros servicios del teléfono.

2. **Evitar que la ventana instalada siga abierta con código viejo**
   - Cuando la aplicación instalada vuelva al frente, comprobar la versión publicada antes de mostrar la clasificación.
   - Si la versión no coincide, bloquear los resultados anteriores y recargar desde internet.
   - Conservar el aviso fijo de actualización en pantallas donde alguien esté llenando información, para no perder su trabajo.

3. **Volver a habilitar el funcionamiento sin señal de forma segura**
   - Después de que la publicación de recuperación haya llegado a los teléfonos, hacer una segunda publicación con un único actualizador controlado.
   - Las páginas se buscarán primero en internet y los archivos guardados se usarán solo cuando realmente no haya señal.
   - La vista previa y el modo de desarrollo nunca instalarán ese actualizador.

4. **Uso inmediato para los teléfonos afectados**
   - Tras la primera publicación, cerrar por completo la aplicación instalada y abrirla nuevamente con conexión.
   - Si un teléfono continúa igual, eliminar únicamente el icono de Masters del Golfo y volver a agregarlo desde la liga publicada; no será necesario reinstalar desde una tienda.

5. **Verificación**
   - Probar en Android y en iPhone como aplicación agregada a la pantalla de inicio.
   - Confirmar que una versión anterior se reemplaza, que la clasificación no muestra datos viejos y que la sesión permanece abierta.
   - Confirmar en la segunda publicación que la aplicación vuelve a abrir sin señal usando la última versión ya descargada.

## Consideración importante

La recuperación requiere **dos publicaciones**. Entre la primera y la segunda, la aplicación seguirá funcionando con internet y conservará su icono, pero el uso sin señal quedará temporalmente desactivado para impedir que una copia dañada vuelva a tomar control.

## Detalles técnicos

- Primera publicación: sustituir `/sw.js` por el trabajador de limpieza en la misma ruta; borrar solo cachés propios de Workbox, reclamar las ventanas abiertas, navegarlas de nuevo y desregistrarse siempre al finalizar.
- Retirar durante esa publicación el registro anterior y sus avisos para que no vuelva a instalarse inmediatamente.
- Segunda publicación: restaurar `vite-plugin-pwa` con `generateSW`, `injectRegister: null`, registro desde un único módulo protegido, `NetworkFirst` para navegación, exclusión de `/~oauth` y sin registro en vista previa/desarrollo.
- Mantener el manifiesto, los iconos y el modo instalado durante ambas publicaciones.
