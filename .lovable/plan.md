# Corregir inscripción de los torneos de prueba

Sí: el torneo normal tiene una inscripción base de **$20,000 MXN**. En los tres torneos de prueba quedó guardada por error como **$20 MXN** porque se usaron `2,000` centavos en lugar de `2,000,000` centavos.

## Cambios

- Actualizar la inscripción base de los tres torneos de prueba — Marlín, Junior y Sábalo — a **$20,000 MXN**.
- Corregir el generador de torneos de prueba para que los nuevos torneos también se creen con **2,000,000 centavos**.
- Actualizar las inscripciones de prueba ya creadas que todavía conservan el total incorrecto de $20, sin tocar las inscripciones ni pagos reales.
- Verificar en la pantalla de inscripción que se muestre **Inscripción Base: $20,000 MXN** y que el total sume correctamente las pollas seleccionadas.

## Alcance técnico

Solo se modificarán datos marcados como prueba y el generador de datos de prueba. El torneo normal y sus cobros no cambian.
