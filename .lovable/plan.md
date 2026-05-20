
# Plan: Patrocinadores y Anuncios in-app

Crear un módulo visual de comunicación dentro de la app, gestionado por MKT, para dar visibilidad a patrocinadores y publicar anuncios institucionales/promos. Sin aprobación previa (MKT publica directo) y con vigencia por fechas.

## 1. Ubicaciones visuales (todas)

1. **Banner rotativo en Home** — Carrusel hero arriba del dashboard (auto-play 5s, swipe en mobile, indicadores). Pieza grande con imagen + título + CTA opcional.
2. **Tira de logos (sponsor strip)** — Fila horizontal de logos en footer del Layout (visible en todas las páginas autenticadas). Logos en escala de grises con hover a color, click abre link.
3. **Banner en Leaderboard** — Banner horizontal compacto arriba del ranking, alta visibilidad durante el evento.
4. **Pantalla "Patrocinadores" dedicada** — Nueva ruta `/patrocinadores` con grid de patrocinadores por nivel (Diamante/Oro/Plata/Bronce) + sección de promos activas. Link en el menú lateral.
5. **Modal/popup al entrar** — Anuncio destacado opcional al abrir la app (1 vez por sesión, con "no mostrar de nuevo" en localStorage).

## 2. Tipos de pieza que MKT puede crear

- **Logo de patrocinador** — Imagen + link + nivel (para sponsor strip y pantalla dedicada).
- **Promoción con imagen + CTA** — Banner visual con título, descripción corta, imagen y botón con link.
- **Anuncio institucional** — Comunicado del torneo (sin patrocinador asociado).
- **Modal/popup** — Pieza tipo promo que se muestra al entrar a la app.

Cada pieza define en qué **ubicación(es)** se muestra (multi-select) y su **vigencia** (fecha inicio/fin).

## 3. Panel de gestión (MKT)

Nueva pestaña en `/marketing` → **"Anuncios in-app"**, con:

- Tabla de anuncios (título, tipo, ubicaciones, vigencia, estado activo/programado/expirado, vistas, clicks).
- Botón "Nuevo anuncio" → formulario con:
  - Tipo (logo / promo / anuncio / modal)
  - Título, descripción, imagen (uploader a bucket `marketing-media`)
  - Link/CTA (URL + texto del botón)
  - Ubicaciones (checkboxes: home, strip, leaderboard, pantalla dedicada, modal)
  - Patrocinador asociado (select de `sponsors` existentes, opcional)
  - Nivel de patrocinio (diamante/oro/plata/bronce, solo si es logo)
  - Fecha inicio + fecha fin
  - Orden/prioridad
- Acciones: editar, pausar, duplicar, eliminar.
- Preview en vivo de cómo se verá la pieza.

## 4. Métricas básicas

Contador de **impresiones** y **clicks** por anuncio para que MKT vea performance. Métricas visibles en la tabla del panel.

## 5. Detalles técnicos

**Nueva tabla `anuncios_inapp`:**
- `id, tipo` (logo|promo|anuncio|modal), `titulo, descripcion, imagen_url, cta_texto, cta_url`
- `sponsor_id` (FK opcional a `sponsors`)
- `nivel_patrocinio` (diamante|oro|plata|bronce, nullable)
- `ubicaciones text[]` (home, strip, leaderboard, pantalla, modal)
- `fecha_inicio, fecha_fin timestamptz`
- `prioridad int, activo bool`
- `impresiones int, clicks int`
- `created_by, created_at, updated_at`

**RLS:**
- SELECT público para piezas activas y vigentes (cualquiera ve banners).
- ALL para roles MARKETING y ADMIN.

**Frontend:**
- Hook `useAnunciosActivos(ubicacion)` que filtra por `now() between fecha_inicio and fecha_fin`.
- Componentes nuevos: `HomeBannerCarousel`, `SponsorStrip`, `LeaderboardBanner`, `WelcomeModal`, página `Patrocinadores.tsx`.
- Panel: `src/components/marketing/AnunciosInAppPanel.tsx` + dialog de creación/edición.
- Funciones RPC ligeras `increment_impresion(id)` y `increment_click(id)`.

**Storage:** Reutilizar bucket `marketing-media` (ya público).

**Sin Edge Functions** — todo client-side + RLS.

## 6. Fuera de alcance (no se hace ahora)

- Segmentación por rol/modalidad (todos ven igual; sólo vigencia por fechas).
- Aprobación por comité (MKT publica directo).
- Notificaciones push o WhatsApp (cancelado previamente).
- A/B testing.

```text
┌─────────────────────────────────────┐
│ HOME                                │
│ ┌─────────────────────────────────┐ │
│ │ [Banner rotativo patrocinador]  │ │ ← home
│ └─────────────────────────────────┘ │
│  Stats / accesos rápidos            │
│                                     │
│  ─── logos patrocinadores ───       │ ← strip
└─────────────────────────────────────┘

LEADERBOARD: [Banner sponsor] + tabla
/patrocinadores: grid por nivel + promos
Modal: 1 vez por sesión al entrar
```

¿Apruebas este plan para implementarlo?
