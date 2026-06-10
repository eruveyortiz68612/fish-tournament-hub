# Plan: arreglar selector de pollas y agregar inscripción desde /pollas

## Problemas detectados

1. **El selector del modal "Mejorar o Agregar Pollas" muestra pollas de otra modalidad (Billfish Mini/Media/Mamastrosa, Atún, Especies Varias) y los radios no responden.**
   - En `MejorarPollasModal.tsx` (línea 104-108) la consulta a `pollas` sólo filtra por `activa = true`, sin filtrar por `modalidad`. Por eso aparecen las 6 pollas de Marlín en un torneo Sábalo.
   - Las pollas Marlín tienen `requiere_id` encadenado (Mamastrosa → Media → Mini). El `togglePolla` bloquea la selección cuando no se cumplen prerrequisitos, lo que el usuario percibe como "el selector no funciona".

2. **En `/pollas` no existe acción para que un equipo pagado, pero no inscrito a la polla, se inscriba.** Hoy sólo se ven los leaderboards.

## Cambios

### 1. Filtrar pollas por modalidad del torneo activo
Archivo: `src/components/equipo/MejorarPollasModal.tsx`

- En `fetchPollas()` obtener primero la `modalidad` del torneo activo (ya se consulta el torneo en `checkTorneoStatus`; ampliar ese select para incluir `modalidad` y `id`, y reusarlo).
- Agregar `.eq("modalidad", torneo.modalidad)` a la consulta de `pollas`.
- Resultado: en torneo Sábalo sólo aparecerá la polla "Polla del torneo Sábalo" ($4,000) y el radio funcionará sin la cadena de prerrequisitos.

### 2. Botón "Inscribirme a esta polla" en `/pollas`
Archivo: `src/pages/Pollas.tsx`

- Determinar, para el usuario actual, su `equipo_id` y su `inscripcion_id` PAGADA del torneo activo (reusar la consulta de `checkAccess`, ampliándola para guardar también `inscripcion.id`).
- Para cada polla mostrada (Sábalo y Marlín), si el equipo del usuario **no** está en `inscritos`, renderizar un botón "Inscribirme a esta polla" en la card del leaderboard.
- Al hacer click, abrir el `MejorarPollasModal` existente con `inscripcionId` y `pollasActuales` del usuario, pre-seleccionando esa polla (pasar un prop opcional `pollaPreseleccionada` y usarlo en el `useEffect` de apertura para setear `selectedPollas`).
- Staff sin equipo no ve el botón.
- Si las inscripciones están cerradas (`torneo.cierre_inscripciones`), el botón se oculta (el modal ya valida y muestra mensaje).

## Detalles técnicos

- `MejorarPollasModal`: añadir prop `pollaPreseleccionadaId?: string`. En el `useEffect([open])` (línea 63), si viene el id, hacer `setSelectedPollas([pollaPreseleccionadaId])` después de cargar `pollasDisponibles`.
- `Pollas.tsx`: nuevo estado `{ inscripcionId, equipoId } | null` cargado tras `checkAccess`. Nuevo estado `upgradeModal: { open, pollaId } | null`. Tras éxito (`onSuccess`), llamar a `fetchPollasLeaderboards(torneoActivo)`.
- No tocar lógica de pagos, comisiones ni edge functions.
- No cambios de schema ni RLS (las consultas ya están permitidas por las políticas existentes).
