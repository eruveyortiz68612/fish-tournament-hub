## Diagnóstico

Revisé la consola y la base de datos. El error real es:

```
PGRST200: Could not find a relationship between 'capturas' and 'participante_id' in the schema cache
```

Esto significa que la query del componente `MediaGallery` **falla por completo** (no se carga ninguna imagen, ni siquiera las que sí tienen relación). La causa: la tabla `capturas` no tiene foreign keys **declaradas** en la base de datos hacia `participantes`, `equipos` ni `torneos` — las relaciones existen por convención de nombre, pero PostgREST necesita la FK formal para hacer embeds anidados como `participantes:participante_id ( nombre )`.

Verifiqué los datos:
- 171 archivos en `captura_media`, 163 ligados a capturas VALIDADO/PUBLICADO
- 154 capturas con `participante_id` poblado, 17 sin él (mayormente MARLIN)
- La relación captura → participante **sí existe** en los datos (todas las JUNIOR recientes tienen participante)

Es decir: los datos están bien, lo que falla es cómo se piden.

## Solución propuesta

Refactorizar `fetchAll()` en `src/components/marketing/MediaGallery.tsx` para hacer la carga en **2 pasos planos** (sin embeds anidados frágiles):

1. **Paso 1**: traer `captura_media` + `capturas` con un solo embed directo (esa relación sí funciona porque `captura_media.captura_id` apunta a `capturas`).
2. **Paso 2**: con los IDs únicos de `torneo_id`, `equipo_id` y `participante_id` recolectados, hacer 3 queries planas (`select * from torneos where id in (...)`, etc.) y armar mapas en memoria.
3. **Paso 3**: mapear cada media row uniendo los datos de los mapas (mismo shape `MediaRow` que ya consume el resto del componente, sin tocar filtros, lightbox, descargas, etc.).

Beneficios:
- Resuelve el error PGRST200 → vuelven a aparecer las imágenes y videos.
- El filtro "Buscar participante (Junior)" funcionará porque ahora sí llegará `participante_nombre` poblado.
- No requiere migración de base de datos ni tocar RLS de otras tablas.
- No afecta a otros módulos que ya consumen estas tablas con sus propias queries.

## Archivo a modificar

- `src/components/marketing/MediaGallery.tsx` — solo la función `fetchAll()` (resto del componente intacto).

## Verificación posterior

Después del fix confirmaré en consola que:
- No aparece el error PGRST200.
- El contador "163 archivos encontrados" se mantiene y los thumbnails sí se renderizan.
- Al filtrar por torneo Junior aparece el input de búsqueda de participante con autocompletado poblado.
