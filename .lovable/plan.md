## Objetivo
Agregar un botón en la página `/equipos` que permita descargar a Excel (.xlsx) la información de los equipos/participantes inscritos según el torneo seleccionado en el filtro.

## Alcance

### Ubicación del botón
- En `src/pages/Equipos.tsx`, junto al selector de torneo (header de la página).
- Ícono `Download` de lucide-react, label: **"Exportar a Excel"**.
- Deshabilitado si `equipos.length === 0`.

### Datos a exportar
Respeta el filtro de torneo activo (`selectedTorneoId`). Si es **"todos"** se exportan todos los torneos.

**Hoja 1 — "Equipos"** (una fila por equipo / inscripción):
- Torneo
- Modalidad torneo (MARLIN / SABALO / JUNIOR)
- Modalidad participación (muro / lancha) — solo aplica JUNIOR
- Nombre equipo / participante (en JUNIOR muestra hijos concatenados)
- Capitán / Adulto responsable
- Email contacto
- Teléfono contacto
- Permiso #
- Vigencia permiso
- Estado equipo (activo / inactivo)
- # Integrantes
- Estado de pago (Pagado / En revisión / Pendiente / Rechazado)
- Método de pago (stripe / transferencia)
- Total pagado (MXN, dividido /100)
- Pollas inscritas (concatenadas con coma)
- Fecha de inscripción

**Hoja 2 — "Participantes"** (una fila por participante):
- Torneo
- Equipo
- Nombre participante
- Rol en equipo
- Es responsable (Sí/No)
- Email
- Teléfono
- Fecha nacimiento
- Estado pago participante

### Implementación técnica
- Librería: **`xlsx`** (SheetJS) — instalar con `bun add xlsx`.
- Generación 100% client-side (no requiere Edge Function).
- Función `handleExportExcel()` en `Equipos.tsx`:
  1. Construye dos arrays de objetos a partir de `equipos` + `inscripciones` ya cargados en estado.
  2. `XLSX.utils.json_to_sheet()` → `XLSX.utils.book_new()` → `XLSX.writeFile()`.
  3. Nombre del archivo: `equipos_<nombre-torneo-o-todos>_<YYYY-MM-DD>.xlsx`.
- Toast de éxito al descargar.

### Permisos
La página ya restringe acceso a roles `ADMIN`, `FINANZAS`, `JUEZ`, así que el botón hereda esa protección. Sin cambios de RLS.

## Archivos afectados
- `src/pages/Equipos.tsx` — agregar botón + función de exportación.
- `package.json` — nueva dependencia `xlsx`.

## Fuera de alcance
- No incluye logos ni fotos de permisos (Excel no es ideal para imágenes; si se quisiera, sería un PDF aparte).
- No genera reportes financieros agregados (eso ya vive en `/finanzas`).
