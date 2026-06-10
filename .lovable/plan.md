Lo que se ve en la captura confirma dos cosas distintas:

- Que Chrome te abra “ya logeado” al escribir solo la dirección es normal si tu sesión sigue guardada en ese perfil.
- Lo que sí está trabado es que ese perfil puede estar usando datos locales/offline viejos y no está entrando al flujo nuevo de actualización.

Plan de corrección:

1. Crear una limpieza completa de emergencia para ese Chrome
   - Agregar soporte para abrir:
     `https://torneosmastersdelgolfo.lovable.app/?resetApp=1`
   - Esa URL limpiará service workers, Cache Storage, IndexedDB offline de la app, localStorage/sessionStorage de la app y sesión local del navegador.
   - Después recargará limpio para que Chrome baje la versión nueva.

2. Centralizar la limpieza en una sola función segura
   - Reutilizar esa misma limpieza desde el banner de “Actualizar ahora”.
   - Evitar tener varias limpiezas parciales donde unas borran caches pero no IndexedDB ni sesión local.

3. Corregir el auto-update para perfiles viejos de Chrome
   - Al iniciar, si detecta `?resetApp=1` o `?sw=off`, limpiar antes de montar React.
   - Mantener el PWA/offline para usuarios normales, pero dar salida a perfiles que quedaron atorados.

4. Ajustar el fallback offline para no “revivir” una sesión vieja cuando sí hay internet
   - Revisar el bootstrap: si hay internet, la app debe validar la sesión real primero.
   - Solo usar usuario cacheado cuando de verdad está offline o el backend no responde.

5. Validación final
   - Confirmar que la URL normal sigue funcionando.
   - Confirmar que la URL con `?resetApp=1` limpia el perfil y fuerza descarga nueva.
   - Confirmar que offline/PWA no queda deshabilitado para usuarios normales.

Resultado esperado:
- Tu Chrome actual deja de estar atorado.
- Si vuelve a pasar, tendrás una URL de recuperación rápida.
- La app instalada/PWA conserva su modo offline.

<presentation-actions>
<presentation-link url="https://docs.lovable.dev/tips-tricks/troubleshooting">Troubleshooting docs</presentation-link>
</presentation-actions>