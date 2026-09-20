# Corregir el rechazo de videos

## Diagnóstico confirmado

**¿Sé cuál es el problema? Sí.**

El archivo se envía a una carpeta privada correcta del usuario, pero la solicitud activa el modo de reemplazo (`x-upsert`). Ese modo exige poder insertar, leer y actualizar el objeto. Actualmente el usuario puede insertar en su carpeta, pero solo puede leer el video después de que ya esté vinculado a la captura; como el vínculo se crea después de terminar la subida, el servidor rechaza el inicio con 403.

## Cambios

1. Quitar el modo de reemplazo de las subidas reanudables, ya que cada intento utiliza un nombre único.
2. Permitir que cada usuario lea únicamente los archivos de su propia carpeta privada desde el momento de subirlos; jueces y equipos conservarán sus accesos actuales.
3. Usar el acceso directo de almacenamiento recomendado para videos grandes, manteniendo la reanudación y los intentos automáticos.
4. Mostrar el código y detalle real del rechazo si vuelve a ocurrir, en lugar del mensaje genérico.
5. Aplicar la misma corrección tanto al envío inicial como a “Reintentar” y “Elegir video otra vez”.

## Verificación

- Probar una subida reanudable autenticada a una ruta nueva.
- Confirmar que se crea el archivo y después queda vinculado a la liberación existente, sin crear otra captura.
- Confirmar que otro equipo no puede abrir el archivo privado.
- Revisar la compilación y los registros de red tras la prueba.

## Alcance

No se borrarán las tres liberaciones existentes de Cachorro ni se cambiarán puntos, horarios o estados.
