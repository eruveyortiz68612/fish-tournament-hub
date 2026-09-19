# Que Danferolli (y 16 equipos más) aparezcan al registrar captura

## Qué está pasando

Danferolli sí está en el sistema: equipo activo, inscripción pagada del torneo real y sus 5 pollas. El problema es la lista de pescadores en la pantalla del juez.

En Marlín, esa lista solo muestra a los integrantes marcados como "pescador"; al responsable del equipo se le excluye porque normalmente no pesca. Danferolli fue dado de alta con una sola persona (el responsable), así que no hay a quién elegir y el equipo desaparece de la lista.

No es un caso aislado: hoy hay 17 equipos pagados en la misma situación:

Bobby's Life, CACHORRITO TEAM, CACHORRO TEAM, CAROLINE, CHEPAZ, Danferolli, Dinamita, Dixie Roma, Great Escape, HCB SANTO, La bonita, PEÑASCO, POCOLOCO, TAIPAN FT, TEAM BlUE DEMON, TICOTIME, TUNAMIGOS.

## Solución propuesta

En la pantalla de captura del juez, si un equipo pagado no tiene ningún pescador registrado, se muestra a su responsable para poder elegirlo (con la etiqueta "responsable"). Así ningún equipo pagado queda fuera de la lista.

Los equipos que sí tienen pescadores siguen exactamente igual: se siguen mostrando solo sus pescadores, sin el responsable.

## Detalles técnicos

- `src/components/jueceo/CapturaManualDialog.tsx`: la carga de participantes deja de filtrar `es_responsable = false` en la consulta; se traen todos los participantes pagados de los equipos inscritos y el filtrado se hace en cliente por equipo: si el equipo tiene al menos un `es_responsable = false`, se listan solo esos; si no tiene ninguno, se lista al responsable.
- Se conserva el comportamiento actual de SABALO (todos los participantes) y el orden por equipo y nombre.
- Sin cambios en base de datos, ni en la lógica de guardado de la captura (la captura se sigue asociando al equipo).

## Verificación

- Abrir el registro manual del juez en el torneo Marlín y confirmar que Danferolli y Dinamita aparecen en la lista.
- Confirmar que un equipo con pescadores (por ejemplo Mantarraya) sigue mostrando solo a sus pescadores.
