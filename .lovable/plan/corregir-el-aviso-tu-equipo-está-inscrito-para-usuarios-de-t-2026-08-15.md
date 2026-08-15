# Corregir el aviso "¡Tu equipo está inscrito!" para usuarios de torneos anteriores

## Problema

Al iniciar sesión, un usuario que participó en un torneo pasado ve una burbuja que dice que ya está inscrito, aunque no se haya inscrito al torneo actual. Además, el menú le oculta el botón de "Inscríbete".

## Causa confirmada

La verificación de inscripción consulta todas las inscripciones pagadas del usuario **sin filtrar por torneo**: basta con tener una inscripción PAGADO de cualquier torneo (incluso finalizado) para que la app lo marque como inscrito.

Segundo detalle: el aviso se muestra una sola vez usando una marca guardada en el dispositivo con nombre genérico, sin distinguir el torneo, así que tampoco vuelve a mostrarse cuando la persona sí se inscribe al torneo nuevo.

## Solución

1. Limitar la verificación al torneo activo actual: solo cuenta como "inscrito" si tiene una inscripción PAGADO en el torneo vigente (no de prueba, no finalizado).
2. Hacer que la marca de "aviso ya mostrado" sea por torneo, de modo que el mensaje de bienvenida aparezca correctamente cuando se inscriba al torneo nuevo y no reaparezca de forma indebida.
3. Verificar que, al corregirse, el botón "Inscríbete" vuelva a aparecer en el menú y en la portada para estos usuarios.

## Detalles técnicos

- `src/context/AppBootstrapContext.tsx`: `fetchInscription(userId)` pasa a recibir/considerar el id del torneo activo y filtra `inscripciones.torneo_id`. Se ajusta el orden de carga (torneo activo antes que la verificación) y la clave de caché offline pasa a `has_inscription_{userId}_{torneoId}`.
- `src/pages/Index.tsx`: la clave de `localStorage` del toast pasa a incluir el id del torneo.
- Sin cambios de base de datos; `Layout.tsx` no requiere edición, se beneficia del valor corregido.
