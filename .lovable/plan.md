# Galería de Marketing — Plan

## Objetivo
Agregar una pestaña **"Galería"** en `/marketing` que muestre todas las imágenes y videos de las capturas de los torneos, con filtros y ordenamientos pensados para que el equipo de Marketing pueda navegar el material para generar posts.

Hoy hay **171 archivos** (79 imágenes + 92 videos) en el bucket privado `capturas`, vinculados vía `captura_media → capturas` (con `torneo_id`, `equipo_id`, `tipo`, `especie`, `puntos`, `estado`, `created_at`).

---

## Esquema de ordenamiento propuesto

La galería tendrá un selector de **orden** y un set de **filtros**, todos aplicables en combinación.

### Ordenamientos (selector único)
1. **Más recientes primero** *(default)* — `original_date` o `created_at` desc. El más útil día a día.
2. **Más antiguas primero** — útil para narrativa cronológica del torneo.
3. **Mayor puntaje primero** — ordena por `capturas.puntos` desc. Ideal para destacar las capturas premiadas.
4. **Por equipo (A-Z)** — agrupa visualmente todo el material de cada equipo junto.
5. **Por especie** — agrupa por `capturas.especie` (Marlin, Dorado, Atún, etc.).
6. **Solo videos / Solo imágenes** — atajo rápido (también disponible como filtro).

### Filtros (combinables, multi-select)
- **Torneo**: dropdown con todos los torneos que tienen media (default: torneo activo).
- **Tipo de media**: Imagen / Video / Ambos.
- **Equipo**: multi-select con buscador.
- **Especie**: chips (Marlin, Dorado, Atún, Pez Vela, etc.).
- **Estado de captura**: por defecto solo `PUBLICADO` y `VALIDADO` (las que ya pueden usarse públicamente). Toggle para incluir `EN_BASCULA`/`REPORTADO` solo para Admin.
- **Rango de fechas**: date-range opcional.
- **Solo destacadas**: capturas con puntaje en el top 10 del torneo.

### Vistas
- **Grid (default)**: mosaico responsivo (4 cols desktop, 2 tablet, 1 móvil) con thumbnails cuadradas, badge de tipo (📷/🎥), badge de puntaje y nombre de equipo en overlay.
- **Lightbox**: clic abre visor a pantalla completa con navegación ⬅️➡️, metadata (equipo, especie, peso, puntos, fecha, juez) y acciones.

### Acciones por item (para Marketing)
- **Descargar** archivo original.
- **Copiar URL firmada** (válida 1h).
- **Crear post** → abre `PostsCalendar`/composer con la media pre-cargada.
- **Marcar como favorito** (futuro, requiere tabla nueva — no en este MVP).

---

## Cambios técnicos

### 1. Nuevo componente `src/components/marketing/MediaGallery.tsx`
- Carga `captura_media` con join a `capturas` (equipo, torneo, especie, puntos, estado).
- Genera signed URLs en lote (bucket `capturas` es privado) con cache local.
- Estado local para filtros + orden, `useMemo` para datasets derivados.
- Paginación o scroll infinito (página de 24 items) — necesario por el límite de 1000 filas y por performance de signed URLs.
- Thumbnails de video usando `<video preload="metadata">` con `#t=0.5` para frame inicial.
- Lightbox con `Dialog` de shadcn + navegación por teclado.
- Reusa `getSignedUrl` siguiendo el patrón de `CapturaMediaGallery.tsx` y `SignedImage.tsx`.

### 2. Editar `src/pages/Marketing.tsx`
- Cambiar `grid-cols-4` → `grid-cols-5` en `TabsList` (de 650px → 800px).
- Agregar `<TabsTrigger value="galeria">` con icono `Images` de lucide.
- Agregar `<TabsContent value="galeria"><MediaGallery /></TabsContent>`.

### 3. Permisos
- Acceso ya restringido por RLS: roles `MARKETING` y `ADMIN` (igual que el resto de `/marketing`).
- RLS de `captura_media` ya permite ver todas a usuarios autenticados con esos roles.
- No se requieren migraciones de DB.

### 4. Performance
- Lazy loading de imágenes con `loading="lazy"`.
- Signed URLs generadas solo para items visibles (intersection observer) o por página.
- Cache de signed URLs en memoria durante la sesión (ttl 50 min, expiran en 60).

---

## Fuera de alcance (futuro)
- Tabla de favoritos / colecciones curadas.
- Tags manuales de Marketing sobre la media.
- Edición/recorte in-app.
- Generación automática de carruseles para Instagram.

---

## Archivos a crear/editar
- **Nuevo**: `src/components/marketing/MediaGallery.tsx`
- **Editar**: `src/pages/Marketing.tsx` (agregar tab)

¿Apruebas? Si quieres ajustar el orden default, los filtros incluidos o sumar la acción "Crear post desde media" en este mismo MVP, dímelo antes de implementar.