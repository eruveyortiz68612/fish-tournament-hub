## Exportar información financiera a Excel

Agregar un botón "Exportar Excel" en el header del módulo de Finanzas (`src/pages/Finanzas.tsx`), junto a "Refrescar" y el selector de torneo. Respeta el filtro de torneo actualmente seleccionado.

### Comportamiento

Al dar clic se genera un archivo `.xlsx` con varias hojas usando la librería `xlsx` (ya instalada en el proyecto):

1. **Resumen** — totales de ingresos, gastos, balance, gastos por comprobar, conteos.
2. **Ingresos** — fecha, tipo, origen, referencia, monto bruto, fee Stripe, monto neto, estado payout, fecha de depósito, reembolsado.
3. **Gastos** — fecha, categoría, proveedor, monto, comprobante (sí/no), torneo.
4. **Pagos programados** — concepto, beneficiario, monto, fecha programada, estado.
5. **Cuentas por cobrar** — deudor, concepto, monto, fecha programada, estado.
6. **Presupuestos** — rubro, planeado, ejecutado, variación.

### Detalles técnicos

- Importar `import * as XLSX from "xlsx"` (mismo patrón que `Equipos.tsx`).
- Convertir montos de centavos a MXN dividiendo /100 al exportar.
- Nombre del archivo: `finanzas-{torneo|todos}-{YYYY-MM-DD}.xlsx`.
- Usar los datos ya cargados en el state (`ingresos`, `gastos`, `pagos`, `cuentasPorCobrar`, `presupuestos`), sin queries adicionales.
- Toast de confirmación al terminar.
