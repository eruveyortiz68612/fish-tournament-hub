# Descarga de videos y fotos desde la Galería de Marketing

## Objetivo
Que desde la pestaña Galería (Marketing) se puedan bajar los videos y fotos de forma confiable: uno por uno y también varios a la vez en un archivo ZIP.

## Cambios

### 1. Descarga individual más confiable (en `src/components/marketing/MediaGallery.tsx`)
- El botón "Descargar" que ya existe al abrir cada foto/video mostrará progreso ("Descargando... 45%") mientras baja el archivo, en vez de quedarse congelado con videos grandes.
- Si la descarga directa falla (videos muy pesados), se ofrece abrir el archivo en una pestaña nueva con su liga temporal como alternativa.
- El nombre del archivo descargado será descriptivo: `equipo_especie_fecha.ext` (ej. `veromar_marlin-azul_20sep.mp4`) salvo que el archivo ya traiga su nombre original.

### 2. Descarga masiva en ZIP
- Modo "Seleccionar": cada miniatura de la galería muestra una casilla para marcarla. Arriba aparece una barra con el conteo de seleccionados y botones:
  - **Descargar seleccionados (ZIP)**
  - **Descargar todo lo filtrado (ZIP)** — baja todo lo que cumpla los filtros actuales (torneo, equipo, tipo, especie), aunque no esté seleccionado.
- El ZIP se genera en el navegador con la librería `jszip` (se agrega como dependencia), descargando los archivos uno por uno con barra de progreso (archivo 3 de 20, porcentaje del actual).
- Se puede cancelar la descarga masiva a la mitad.
- Protección: si la selección supera 50 archivos, se pide confirmación avisando que puede tardar varios minutos.

### 3. Sin cambios en servidor ni permisos
- Todo usa las ligas temporales firmadas que la galería ya genera; no se tocan tablas, permisos ni funciones del backend.

## Detalles técnicos
- Nueva dependencia: `jszip` (solo navegador, sin cambios de backend).
- Se reutiliza el caché de ligas firmadas existente (`signedUrlCache`) para no regenerar ligas durante el armado del ZIP.
- Las descargas se hacen en secuencia (no en paralelo) para no saturar la conexión.
- Verificación: build sin errores y prueba en el preview descargando un video individual y un ZIP con varios archivos.

## Nota
Los videos pueden pesar hasta 500 MB cada uno; el ZIP de muchos videos será grande y tardará según la conexión. Para respaldos completos masivos (cientos de videos) convendría después una descarga por lote desde el servidor, que quedaría como mejora futura si la necesitas.
