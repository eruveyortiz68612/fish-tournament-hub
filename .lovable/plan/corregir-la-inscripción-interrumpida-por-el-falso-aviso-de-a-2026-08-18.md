# Corregir la inscripción interrumpida por el falso aviso de actualización

## Diagnóstico confirmado

- Los comprobantes del usuario sí llegaron al almacenamiento en varios intentos recientes, pero no se creó ninguna inscripción correspondiente.
- El flujo intenta crear al responsable y al resto de participantes en una sola operación. La política vigente solo permite agregar integrantes adicionales cuando el usuario ya pertenece al equipo, por lo que el lote puede ser rechazado.
- La app clasifica cualquier rechazo de seguridad en `participantes` como si fuera una versión antigua. Por eso muestra “Recargar ahora”, aunque el problema real no es el caché.
- La acción de actualización recarga y limpia estado local; además, la comprobación periódica de versión puede ejecutarse durante `/inscripcion`. Ambas rutas pueden borrar el formulario en curso.

## Lo que NO cambia (aclaración)

- La inscripción sigue siendo un solo flujo: capturas equipo, **todos** los participantes, pollas, resumen y pago, y se envía todo junto con un solo botón.
- No se divide la inscripción en varias etapas ni se pide pagar por participante por separado.
- La opción de agregar participantes extra después de estar inscrito se conserva tal cual.

## Cambios

1. **Guardar el equipo completo sin que lo rechace la seguridad**
   - El envío sigue siendo uno solo desde la pantalla de pago; lo que se ajusta es el orden interno con el que se guardan los registros.
   - Primero se guarda al integrante ligado a la cuenta que está inscribiendo, y de inmediato, en la misma operación de envío, el resto del equipo capturado en el formulario.
   - Si algún integrante fallara, la inscripción no se crea a medias: se informa el error y se puede reintentar con los datos ya capturados en pantalla.
   - Aplica igual para Marlín y Junior; Sábalo se mantiene como registro individual.
   - Se conserva la protección contra doble envío y la reutilización de equipos de intentos incompletos.


2. **Eliminar el falso mensaje de “versión antigua”**
   - Dejar de interpretar automáticamente los rechazos de seguridad de equipos, participantes e inscripciones como caché obsoleto.
   - Mostrar el error real y recuperable cuando falle una etapa, sin recargar ni sacar al usuario del formulario.
   - Añadir contexto por etapa al registro técnico para distinguir carga, equipo, participantes e inscripción.

3. **No interrumpir formularios con actualizaciones de la PWA**
   - Posponer cualquier aviso o recarga de actualización mientras el usuario esté en `/inscripcion` u otra ruta crítica.
   - Aplicar la actualización cuando navegue a una pantalla segura.
   - Cambiar la acción manual de actualización para preservar la sesión y evitar una limpieza destructiva innecesaria.
   - Impedir que la verificación periódica de versión fuerce un reset mientras hay un formulario crítico abierto.

4. **Recuperación y limpieza del intento**
   - Mantener los datos del formulario en pantalla ante errores para que el usuario pueda reintentar sin volver a capturarlos ni seleccionar otra vez el comprobante.
   - Si el proceso falla después de subir un archivo pero antes de crear la inscripción, retirar ese archivo huérfano cuando sea seguro hacerlo.

## Validación

- Probar una inscripción por transferencia completa con varios participantes y comprobante.
- Confirmar que se crean equipo, responsable, participantes, inscripción y pollas, y que termina en la pantalla de inscripción pendiente.
- Simular un fallo intermedio y verificar que no aparece el aviso de versión, no hay recarga y el formulario conserva sus datos.
- Simular una actualización disponible durante la inscripción y comprobar que se difiere hasta salir de la ruta crítica.