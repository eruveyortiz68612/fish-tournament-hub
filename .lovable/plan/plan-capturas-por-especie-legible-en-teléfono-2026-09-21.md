# Plan: "Capturas por especie" legible en teléfono

## Problema
En teléfono las leyendas de las tarjetas de especies se cortan ("Marlines li...", "Pez Vela li...") porque el nombre va truncado en una sola línea junto al número.

## Diseño elegido
Opción "Tarjetas elegantes": número grande arriba, nombre completo de la especie debajo en mayúsculas pequeñas ocupando todo el ancho de la tarjeta (puede ir en dos líneas, nunca cortado), y una pequeña línea de acento al pie de cada tarjeta. Encabezado de sección con icono y línea divisoria.

## Cambios
1. **`src/components/DashboardStats.tsx`** (solo la sección "Capturas por especie", líneas ~244-266):
   - Tarjeta pasa de fila (icono + texto) a columna: número grande (`text-3xl font-bold`) arriba, nombre completo debajo con `whitespace-normal` y sin `truncate`, altura mínima uniforme.
   - Icono discreto en la esquina o como acento de color al pie (línea corta con el color de la especie).
   - Se conservan colores semánticos del tema (`bg-card`, `text-primary`, `text-muted-foreground`) y los colores de acento por especie ya definidos; nada de valores fijos que rompan el tema.
   - Grid igual: 2 columnas en móvil, 3 en tablet, 6 en escritorio.
   - Pie de sección discreto: "Estadísticas actualizadas en tiempo real".
2. Sin cambios en datos, RPC ni otras secciones (tarjetas de totales quedan igual).

## Verificación
- Build OK y captura en el preview a 360-390 px confirmando que los seis nombres se leen completos.
