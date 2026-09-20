# Corregir definitivamente el video de Cachorro

## Diagnóstico confirmado

- Cachorro tiene **tres liberaciones de Pez Vela registradas con la misma hora de captura (08:49)** y ninguna tiene video adjunto.
- No existe ningún archivo de la cuenta de Cachorro en el almacenamiento; la transferencia nunca completó el primer bloque.
- El acceso y el tamaño permitido están correctos: la carpeta acepta archivos de hasta 300 MB y la cuenta puede subir en su propia carpeta.
- La causa está en el control agregado al envío: actualmente, si el primer bloque de 6 MB no termina en 20 segundos, la app **cancela** la transferencia y vuelve a intentar. En una conexión móvil lenta, ese bloque normalmente tarda más de 20 segundos, así que los tres intentos se cancelan antes de poder avanzar.
- El botón de reenvío usa ese mismo mecanismo y muestra un mensaje genérico que oculta la causa.

## Corrección inmediata

1. **No cancelar una transferencia lenta**
   - A los 20 segundos, mostrar “El video está tardando en comenzar”, pero dejar la transferencia activa.
   - Activar el control de atasco de 45 segundos solamente después de que ya se haya confirmado avance; no usarlo mientras se está enviando el primer bloque.
   - Mantener la reanudación por bloques si la conexión sí se corta.

2. **Reenvío limpio para la liberación existente**
   - Al elegir nuevamente el video, descartar cualquier intento incompleto anterior de ese archivo y comenzar una transferencia nueva.
   - Adjuntar el archivo a la liberación seleccionada, sin crear otra captura ni modificar su hora.
   - Evitar que varios toques puedan iniciar reenvíos simultáneos.

3. **Mostrar el error real y permitir recuperación**
   - Diferenciar sesión vencida, archivo ilegible, tamaño excedido, conexión interrumpida y rechazo del servidor.
   - Mostrar **Reintentar** sin obligar a seleccionar de nuevo cuando el teléfono todavía conserva acceso al archivo.
   - Si el teléfono perdió acceso al archivo, mostrar **Elegir video otra vez**.

4. **Evitar duplicados mientras falta el video**
   - Si la liberación ya está registrada y solo falta el archivo, llevar al usuario a reenviar sobre esa misma liberación.
   - No crear una nueva liberación por cada intento de video.

5. **Verificación**
   - Probar un video grande con conexión limitada para confirmar que supera los primeros 20 y 45 segundos sin cancelarse.
   - Confirmar que aparece un solo archivo en la liberación elegida y que el juez puede reproducirlo.
   - Revisar la app en teléfono y comprobar que el mensaje indica progreso real o una causa específica.

## Alcance

- Se corrige el envío inicial y el reenvío de videos.
- No se cambian puntos, leaderboard, pollas ni validación del juez.
- Las tres liberaciones ya registradas de Cachorro no se borrarán automáticamente; se revisarán por separado después de recuperar el video para conservar únicamente la correcta.
