# Bloquear liberaciones si el equipo no compró la polla C&R

Solo aplica al torneo de Marlín. Junior y Sábalo siguen igual.

## Regla

Un equipo solo puede reportar una liberación (Catch & Release) si tiene pagada y activa la "Polla Marlín C&R" en su inscripción de ese torneo. Si no la tiene:

- El participante no puede elegir "Liberación" al registrar su captura ni subir el video de validación.
- El juez tampoco puede capturar una liberación para ese equipo (bloqueo total, sin excepción).
- En ambos casos aparece el mensaje: "Este equipo no está participando en la polla Marlín C&R, por lo que no puede registrar liberaciones."

## Qué verá el participante

En la pantalla de registrar captura, la opción "Liberación" aparece deshabilitada con una nota explicando que su equipo no compró la polla C&R y un enlace a Mi Equipo para agregarla. Si ya tiene la polla, todo funciona como hoy.

## Qué verá el juez

En la captura manual, al elegir un equipo sin la polla C&R, el tipo "Liberación" queda deshabilitado con el mismo aviso; si intenta guardar, se muestra el mensaje y no se registra.

## Detalles técnicos

- Nueva función de base de datos `equipo_tiene_polla_cr(_equipo_id uuid, _torneo_id uuid)` (SECURITY DEFINER, STABLE): verdadera si existe `inscripcion_pollas.estado = 'activa'` con `polla_id = a84670f2-45b8-45a6-991a-c14ce92dc5bb` en una inscripción `PAGADO` del equipo para ese torneo.
- Nuevo trigger BEFORE INSERT/UPDATE en `capturas`: si `tipo = 'LIBERACION'` y la modalidad del torneo es `MARLIN`, lanza excepción cuando `equipo_tiene_polla_cr` es falso. Esto cubre también el modo prueba y cualquier ruta de guardado (incluida la cola offline).
- `src/pages/RegistrarCaptura.tsx`: consultar la polla C&R del equipo al cargar; deshabilitar el `SelectItem` "Liberación", forzar `tipo = 'PESAJE'` y mostrar el aviso. El uploader de video solo se muestra tras un tipo válido.
- `src/components/jueceo/CapturaManualDialog.tsx`: al seleccionar equipo/participante, cargar si ese equipo tiene la polla C&R; deshabilitar "Liberación" y bloquear el guardado con toast.
- Consulta compartida en un pequeño helper (p. ej. `src/lib/pollaCR.ts`) usando el id de la polla C&R para Marlín, para no duplicar lógica.
- Sin cambios en leaderboard, pollas ni pagos.
