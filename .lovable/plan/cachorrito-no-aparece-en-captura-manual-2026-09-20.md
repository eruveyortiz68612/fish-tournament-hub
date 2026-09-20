# Cachorrito no aparece en captura manual

## Qué encontré (verificado en los datos)

- Hay **dos equipos llamados CACHORRITO TEAM**, ambos del mismo correo (frd@intra.mx):
  - Uno del 1 de septiembre, con el pago **rechazado** (cap. Diego Camarillo).
  - Otro del 18 de septiembre, con la inscripción **pagada de $117,500** (cap. Francisco Ruiz Diaz). Este es el bueno.
- El equipo bueno tiene un solo integrante (Francisco Ruiz Diaz) y su estado de pago quedó en **"en revisión"**, no en "pagado".
- La lista de captura manual del juez solo muestra integrantes marcados como **pagados**, por eso el equipo no aparece.
- La causa: el integrante no quedó ligado a su inscripción, así que cuando se marcó el pago como aprobado, el sistema no lo actualizó junto con la inscripción.
- Le pasa lo mismo a otros dos equipos con inscripción pagada: **TAIPAN FT** (3 integrantes) y **TICOTIME** (4 integrantes). Tampoco aparecen para captura manual.

## Qué haría

1. **Corregir los datos de los tres equipos**: marcar como pagados a los integrantes de CACHORRITO TEAM, TAIPAN FT y TICOTIME, y ligarlos a su inscripción para que no se vuelva a desincronizar.
2. **Evitar que se repita**: ajustar la regla automática para que, al aprobar un pago, se actualicen los integrantes del equipo aunque no estén ligados a la inscripción.
3. **Red de seguridad en la pantalla del juez**: si un equipo con inscripción pagada no tiene ningún integrante marcado como pagado, mostrarlo de todos modos en la lista de captura manual, para que el juez nunca se quede sin poder registrar una captura.
4. **Comprobar** que CACHORRITO TEAM, TAIPAN FT y TICOTIME ya aparezcan en el selector de captura manual.

## Sobre el equipo duplicado

El CACHORRITO TEAM viejo (pago rechazado, del 1 de septiembre) sigue activo y puede confundir al juez, porque aparecerán dos con el mismo nombre. Propongo desactivarlo, pero **solo si me lo confirmas**; si prefieres dejarlo, no lo toco.

## Detalles técnicos

- Migración de datos: `UPDATE public.participantes SET estado_pago='PAGADO', inscripcion_id=<insc> ...` para los equipos con `inscripciones.estado_pago='PAGADO'` del torneo activo cuyos integrantes siguen en `EN_REVISION`.
- `public.sync_participantes_pago()`: en la rama `PAGADO`, actualizar por `equipo_id = NEW.equipo_id` (además de `inscripcion_id = NEW.id`).
- `src/components/jueceo/CapturaManualDialog.tsx` (carga de participantes, ~líneas 140-195): si tras filtrar por `estado_pago='PAGADO'` un equipo inscrito y pagado se queda sin integrantes, incluir a sus integrantes del equipo igualmente.
- Sin cambios en puntuación, RLS de otras tablas, ni en el flujo de subida de video.
