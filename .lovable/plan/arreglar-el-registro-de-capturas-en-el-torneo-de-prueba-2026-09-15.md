# Arreglar el registro de capturas en el torneo de prueba

## Qué está pasando

El usuario de pruebas (Capitán Prueba, equipo "🧪 Los Marlins") sí está bien ligado a su equipo y su inscripción está pagada en el torneo de prueba de Marlín. El bloqueo viene de las reglas de acceso:

- Los torneos de prueba solo son visibles para el personal (staff).
- La regla que permite registrar una captura verifica, dentro de la misma consulta, que el torneo exista y esté abierto. Como el torneo de prueba está oculto para quien no es staff, esa verificación falla y el sistema responde "new row violates row-level security policy for table capturas".

Resultado: cualquier participante que no sea staff no puede registrar capturas en un torneo de prueba, aunque su equipo esté correctamente inscrito.

## Solución propuesta

1. Permitir que un participante vea el torneo de prueba en el que su equipo está inscrito (sigue oculto para todos los demás; los torneos reales no cambian).
2. Cambiar la verificación de "torneo abierto" al registrar una captura para que use una función interna del servidor, en vez de depender de la visibilidad del torneo. Así la regla evalúa lo que realmente importa: que el torneo exista, no esté finalizado y no tenga la báscula cerrada.

Con esto, el capitán de prueba puede registrar capturas normalmente y nada cambia en producción: los torneos reales, los permisos de jueces y el resto de las reglas quedan igual.

## Detalles técnicos

- Nueva función `public.torneo_acepta_capturas(_torneo_id uuid)` (SECURITY DEFINER, `search_path = public`): devuelve true si el torneo existe con `finalizado = false` y `cerrado_capturas = false`.
- Reemplazar la política `Team members can create capturas` en `public.capturas`: el `EXISTS (SELECT ... FROM torneos ...)` pasa a `public.torneo_acepta_capturas(torneo_id)`; el resto del `WITH CHECK` (miembro del equipo, o ADMIN/JUEZ/OPERACIONES) se conserva sin cambios.
- Ampliar la política de lectura de `public.torneos` para incluir torneos de prueba donde el usuario participa, vía función SECURITY DEFINER que revise `participantes` + `inscripciones` del torneo.
- Sin cambios en el código del frontend ni en funciones de servidor.

## Verificación

- Iniciar sesión como `capitan.prueba@torneosmastersdelgolfo.com`, seleccionar el torneo de prueba de Marlín y registrar una captura con foto.
- Confirmar que un usuario sin relación con torneos de prueba sigue sin verlos.
