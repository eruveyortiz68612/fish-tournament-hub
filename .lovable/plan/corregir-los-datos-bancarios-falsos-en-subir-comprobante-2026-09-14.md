# Corregir los datos bancarios falsos en "Subir comprobante"

## Qué pasa

Esos datos (BBVA, CLABE 012180001234567890, "Torneos de Pesca SA") son un texto de ejemplo que quedó escrito a mano en la pantalla de pago de pollas ("Mejorar pollas" → Subir comprobante). No vienen de ninguna cuenta real registrada.

En cambio, la pantalla de inscripción sí muestra las cuentas correctas:
- Santander — Cuenta 65505535145 — CLABE 014905655055351457
- Banorte — Cuenta 1153291639 — CLABE 072905011532916399

## Qué haré

1. Crear un único bloque reutilizable con los datos de transferencia (Santander y Banorte, más el concepto).
2. Usarlo en la pantalla de pago de pollas, eliminando por completo el texto falso de BBVA.
3. Usar ese mismo bloque en la pantalla de inscripción, para que ambas muestren siempre lo mismo y no se vuelvan a desincronizar.

## Detalles técnicos

- Nuevo componente `src/components/DatosTransferencia.tsx` con las cuentas y un prop para el concepto.
- Reemplazar las líneas hardcodeadas en `src/components/equipo/MejorarPollasModal.tsx` (≈649-652) y el bloque en `src/components/inscripcion/MetodoPagoSelection.tsx` (≈187-206).
- Sin cambios en base de datos ni en lógica de pagos.
