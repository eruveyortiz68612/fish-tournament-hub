

# Plan: Rediseno de la Pagina de Jueceo - Vista de Lista Compacta con Detalle al Click

## Problema Actual

Las capturas en cada tab (Pendientes, Aprobadas, Rechazadas) se muestran como tarjetas grandes con toda la informacion expandida (galeria de fotos, datos del equipo, detalles de peso/longitud, botones de accion). Esto ocupa mucho espacio y dificulta la navegacion cuando hay muchas capturas.

## Solucion

Cambiar a una **vista de tabla compacta** en cada tab, donde cada captura se muestra en una sola fila con informacion resumida. Al hacer click en una fila, se abre un Dialog con el detalle completo y las acciones de aprobar/rechazar.

## Diseno Visual

```text
Tab: Pendientes (5)

  Especie          Tipo        Equipo          Fecha          Puntos Est.
  Marlin Azul      LIBERACION  Los Marlines    24/02/2026     300 pts    >
  Dorado           PESAJE      Team Dorado     23/02/2026     250 pts    >
  Marlin Blanco    LIBERACION  Barracudas      23/02/2026     100 pts    >
```

Al hacer click en una fila se abre un Dialog con:
- Galeria de fotos/videos (CapturaMediaGallery)
- Info del equipo y torneo
- Detalles de peso, longitud, puntos calculados
- Botones de Aprobar / Rechazar (solo en Pendientes)
- Motivo de rechazo (en tab Rechazadas)

## Cambios

### 1. Tab Pendientes
- Reemplazar el grid de tarjetas `CapturaReview` por una tabla compacta
- Columnas: Especie, Tipo (badge), Equipo, Fecha, Puntos estimados
- Click en fila abre Dialog con el contenido completo de `CapturaReview` + botones de accion

### 2. Tab Aprobadas
- Reemplazar las Cards por la misma tabla compacta
- Columnas: Especie, Tipo, Equipo, Fecha, Puntos
- Click en fila abre Dialog con detalle (sin botones de accion)

### 3. Tab Rechazadas
- Reemplazar las Cards por tabla compacta
- Columnas: Especie, Tipo, Equipo, Fecha, Motivo (truncado)
- Click en fila abre Dialog con detalle completo incluyendo motivo de rechazo

### 4. Dialog de Detalle
- Nuevo estado `selectedCaptura` en `Jueceo.tsx`
- El Dialog muestra la galeria de medios, info del equipo/torneo, detalles de captura
- Para capturas pendientes: incluye los botones Aprobar/Rechazar que abren el sub-dialog de revision existente en `CapturaReview`

## Archivo a Modificar

| Archivo | Cambio |
|---------|--------|
| `src/pages/Jueceo.tsx` | Reemplazar tarjetas/cards por tablas compactas en los 3 tabs, agregar Dialog de detalle con estado `selectedCaptura` |

## Detalles Tecnicos

- Se importan los componentes `Table`, `TableBody`, `TableCell`, `TableHead`, `TableHeader`, `TableRow` y `Dialog`
- Se agrega estado `selectedCaptura` y `isDetailOpen` para controlar el modal
- El componente `CapturaReview` se sigue usando DENTRO del Dialog de detalle para las capturas pendientes (mantiene toda la logica de aprobacion/rechazo)
- Para aprobadas y rechazadas, el Dialog muestra la info en modo lectura
- Las filas usan `cursor-pointer` y `hover:bg-muted/50` para indicar que son clickeables

