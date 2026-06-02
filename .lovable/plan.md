## Problema
En el panel Finanzas → Ingresos solo se muestran los primeros 20 registros (`ingresos.slice(0, 20)` en `src/pages/Finanzas.tsx:939`). No hay forma de ver los demás.

## Solución
Reemplazar el `slice(0, 20)` fijo por paginación client-side usando el componente `Pagination` ya existente (`src/components/ui/pagination.tsx`).

### Cambios en `src/pages/Finanzas.tsx`
1. Agregar estado `ingresosPage` (default 1) y constante `INGRESOS_PER_PAGE = 20`.
2. Calcular:
   - `totalPages = Math.ceil(ingresos.length / 20)`
   - `paginatedIngresos = ingresos.slice((page-1)*20, page*20)`
3. Reemplazar `ingresos.slice(0, 20).map(...)` por `paginatedIngresos.map(...)`.
4. Debajo de la tabla de ingresos, renderizar controles de paginación (Anterior, números de página, Siguiente) solo si `totalPages > 1`.
5. Mostrar texto "Mostrando X–Y de Z ingresos".

### Fuera de alcance
No tocar las otras pestañas (gastos, pagos, cuentas por cobrar) en este cambio; si las quieres también paginadas, lo hago en un paso siguiente.
