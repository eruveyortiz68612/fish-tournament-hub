# Agrupar el reporte de ingresos por equipo

## Qué pasa hoy (confirmado)

En Finanzas, la pestaña de ingresos muestra una tabla plana: cada renglón es un ingreso individual (inscripción, polla, etc.) ordenado por fecha, con paginación. Los pagos de un mismo equipo aparecen dispersos en la lista.

## Qué se va a hacer

1. **Agrupar por equipo**: cada equipo pasa a ser un renglón principal que muestra:
   - nombre del equipo (usando la lógica actual que ya resuelve el equipo de inscripciones y pollas),
   - su última fecha de pago,
   - número de pagos,
   - total neto acumulado del equipo.
2. **Ordenar los grupos por última fecha de pago** (el que pagó más recientemente aparece primero).
3. **Detalle al hacer clic**: al tocar el renglón del equipo se despliega el detalle con todos sus ingresos (inscripción, cada polla, etc.), conservando las columnas y acciones actuales: tipo, origen, referencia, comprobante, neto, verificación Stripe, estado de depósito, reembolsos, editar/eliminar/recibo PDF.
4. **Renglones sin equipo identificable** (manuales sin referencia): se agrupan bajo una sección "Otros ingresos" al final, con el mismo detalle desplegable.
5. La paginación pasa a contar **grupos** (equipos), no renglones individuales.
6. Sin cambios en base de datos, funciones de servidor ni en la exportación a Excel; es solo reorganización visual del reporte.

## Detalle técnico

- `src/pages/Finanzas.tsx`: memo `gruposIngresos` que agrupa `ingresos` por la clave de equipo resuelta con `ingresoEquipoMap` (misma cascada actual: referencia directa, polla → inscripción, pi_* → inscripción, texto de origen). Cada grupo: `equipo`, `ultimaFecha` (max de `fecha`), `totalNeto` (suma de `monto_neto ?? monto`, ignorando tachados por reembolso solo visualmente), `items[]` ordenados por fecha desc.
- Estado `expandedEquipos: Set<string>` para colapsar/expandir; el renglón principal usa un botón con chevron (`ChevronDown`/`ChevronRight`) y `colSpan` para el detalle, reutilizando las celdas ya existentes del renglón individual.
- Los grupos se ordenan por `ultimaFecha` descendente; la paginación opera sobre el arreglo de grupos.
