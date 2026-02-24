
# Plan: Rediseño de la Página de Equipos - Vista de Lista Compacta con Detalle al Click

## Problema Actual

La página de Equipos muestra cada equipo como una tarjeta grande con TODA la información expandida (capitán, contacto, permiso, inscripción, pollas, participantes, ficha de pago). Esto hace que la lista sea muy larga y difícil de navegar, especialmente con muchos equipos.

## Solución

Cambiar a una **vista de lista compacta agrupada por estado**, donde cada equipo se muestra en una sola fila con información resumida. Al hacer click en un equipo, se abre un Dialog/modal con todo el detalle completo.

## Diseño Visual

```text
Equipos Registrados          [Torneo: Marlin 2026 (Activo) v]

--- Activos (12) -------------------------------------------
  Equipo              Capitán         Participantes  Pago       
  Los Marlines        Juan Pérez      4              Pagado    >
  Team Dorado         María López     3              Pendiente >
  Barracudas FC       Carlos Ruiz     5              Pagado    >

--- Inactivos (2) ------------------------------------------
  Equipo              Capitán         Participantes  Pago
  Los Tiburones       Pedro Gómez     4              Pagado    >
  Delfines MX         Ana Torres      3              Pagado    >
```

Al hacer click en una fila se abre un modal con:
- Información del equipo (capitán, contacto, permiso, foto de permiso)
- Información de inscripción (total, método de pago, referencia, fecha)
- Pollas seleccionadas
- Ficha de pago (imagen)
- Lista de participantes

## Cambios en `src/pages/Equipos.tsx`

### 1. Nuevo estado para el equipo seleccionado
- Agregar `selectedEquipo` para controlar qué equipo mostrar en el modal de detalle

### 2. Agrupar equipos por estado
- Separar la lista en grupos: "Activos" e "Inactivos" (u otros estados que existan)
- Cada grupo tiene un encabezado colapsable con el conteo de equipos

### 3. Vista de lista compacta
- Reemplazar las tarjetas grandes por una tabla simple por cada grupo
- Columnas: Nombre del equipo, Capitán, Num. Participantes, Estado de Pago
- Cada fila es clickeable y abre el modal de detalle

### 4. Modal de detalle
- Reutilizar todo el contenido que actualmente se muestra en las tarjetas (info del equipo, inscripción, participantes, imágenes)
- Se muestra en un Dialog grande al hacer click en la fila

## Archivo a Modificar

| Archivo | Cambio |
|---------|--------|
| `src/pages/Equipos.tsx` | Reemplazar tarjetas por lista agrupada + modal de detalle |

## Detalles Técnicos

- Se usan componentes `Collapsible` para las secciones por estado (abiertas por defecto)
- El Dialog reutiliza exactamente el mismo contenido de detalle que hoy tienen las tarjetas
- Se mantiene el selector de torneo existente sin cambios
- Se mantiene el Dialog de imagen ampliada existente
