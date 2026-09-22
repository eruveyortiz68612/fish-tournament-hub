# Volver a ver Stripe y depósito a banco en el reporte de ingresos

## Qué pasa hoy (verificado)

Las banderas no se desactivaron: siguen ahí, pero quedaron escondidas cuando el reporte se agrupó por equipo.

- El renglón principal (el del equipo, que es lo que se ve al abrir Finanzas) deja las columnas "Stripe" y "Payout a banco" **en blanco**.
- Las banderas solo aparecen al hacer clic en el equipo y desplegar el detalle de cada pago; ahí sí sale "✓ Verificado / Sin verificar / Manual" y "Depositado / En tránsito / Pendiente".

Datos actuales en la base: de 251 ingresos, 29 tienen pago con tarjeta (24 inscripciones + 5 pollas), todos verificados contra Stripe; el resto son transferencias o registros manuales, que por definición salen como "Manual".

## Qué se va a hacer

1. **Resumen en el renglón del equipo**: en la columna "Stripe" mostrar el estado del grupo — "Tarjeta X/Y verificados" cuando hay pagos con tarjeta, o "Manual" si todos fueron transferencia.
2. **Columna "Payout a banco" en el renglón del equipo**: mostrar el estado agregado de sus pagos con tarjeta — "Depositado", "En tránsito" o "Pendiente" (si se mezclan, gana el estado menos avanzado, con el número de pagos entre paréntesis); guion si no hay pagos con tarjeta.
3. **Detalle sin cambios**: al desplegar, cada pago conserva sus banderas actuales.
4. **Filtro rápido** arriba de la tabla: Todos / Solo tarjeta / Pendientes de depósito, para aislar de un vistazo lo que aún no llega al banco.

Sin cambios en base de datos, en la sincronización con Stripe ni en la exportación a Excel.

## Detalle técnico

- `src/pages/Finanzas.tsx`: en el memo `gruposIngresos` agregar por grupo `stripeCount`, `verificadosCount` y `payoutEstado` (peor estado entre `stripe_payout_status` de sus items: failed/canceled > pending/null > in_transit > paid).
- En el renglón del grupo (líneas ~1177-1183) sustituir el `colSpan={3}` final por dos celdas con esos badges más la celda vacía de acciones, reutilizando los mismos estilos de badge del renglón de detalle.
- Filtro como estado local aplicado antes de agrupar; se reinicia la paginación al cambiarlo.
