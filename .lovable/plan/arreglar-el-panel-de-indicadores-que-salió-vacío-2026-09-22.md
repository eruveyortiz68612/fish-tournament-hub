# Arreglar el panel de indicadores que salió vacío

## Qué pasó

Ya encontré la causa exacta. Al agregar los indicadores nuevos (rechazos separados, liberaciones que subió el juez, usuarios con versión vieja), el cálculo del panel pasó de 50 a más de 50 datos, y la base tiene un límite duro: no acepta armar un resultado con más de 100 piezas de información de golpe.

Al pedir los indicadores, el servidor responde con el error `cannot pass more than 100 arguments to a function`, así que el panel no recibe nada y todas las tarjetas se quedan sin datos. No se perdió información: los datos están completos, solo falla el armado del paquete.

Lo comprobé pidiendo los indicadores como administrador: respuesta 500 con ese mensaje. Y corriendo por separado los bloques nuevos, todos devuelven bien sus números (15 liberaciones subidas por el juez, la lista de usuarios con versión vieja, los rechazos clasificados).

## Qué se cambia

Se parte el armado del resultado en varios bloques que luego se unen, de modo que ninguno pase del límite. Los indicadores, sus nombres y sus números quedan exactamente iguales; solo cambia la forma interna de armarlos.

Después de aplicarlo, verifico que el panel responda y que cada tarjeta muestre su número.

## Detalle técnico

- `get_app_kpis(_desde, _torneo_id)`: el único `jsonb_build_object(...)` (más de 100 argumentos) se divide en cuatro bloques temáticos —sesiones/errores, subidas y versiones, rendimiento y áreas, capturas y validación— concatenados con `||` en `v`. Mismas llaves, mismo orden lógico, misma semántica.
- Sin cambios en `AppMonitorPanel.tsx` ni en el resto del frontend.
- Verificación: llamada REST autenticada a `rpc/get_app_kpis` esperando 200 y todas las llaves presentes.
