# Dos formas de probar sin tocar producción

## Opción A — Modo prueba manual (lo que ya quedó implementado)

Tú activas la franja de "Modo prueba", eliges torneo de prueba (Marlín, Junior o Sábalo) y recorres la app como si fueras participante, juez o finanzas.

- A favor: pruebas reales de extremo a extremo, ves la app tal cual la ve un usuario, detectas detalles visuales y de flujo.
- En contra: toma tiempo tuyo, hay que repetir todo a mano cada vez que se cambia algo.

## Opción B — Yo corro las pruebas internamente

Yo manejo la app automáticamente (igual que cuando reproduje el problema del pago de pollas de Travesía) contra el torneo de prueba, con una cuenta de prueba, y te reporto qué funciona y qué falla con capturas de pantalla.

- A favor: rápido, repetible, sin trabajo tuyo, se puede repetir después de cada cambio.
- En contra: yo pruebo lo que se define en la lista; no sustituye tu criterio sobre cómo se ve y se siente la app, y no prueba pagos reales con tarjeta.

## Recomendación: las dos, en este orden

1. Yo corro la ronda automática y arreglo lo que salga mal.
2. Tú entras en modo prueba solo a revisar lo que ya pasó la ronda automática.

## Qué probaría yo automáticamente

Sobre los tres torneos de prueba, con cuentas de prueba:

- Registro/inicio de sesión y llegada al inicio.
- Inscripción completa: datos del equipo, participantes, selección de pollas, transferencia simulada con comprobante, envío correcto sin el aviso falso de "versión antigua".
- Finanzas: la inscripción aparece pendiente, se aprueba y las pollas se activan solo entonces; y al rechazar, quedan rechazadas.
- Pollas: contadores correctos y compra posterior con prerrequisitos automáticos.
- Jueceo: reportar captura, pesaje/medición, aprobar y publicar; puntos con decimales.
- Leaderboard: equipos inscritos, cuenta regresiva y puntos correctos por modalidad.
- Avisos: publicar un aviso y verlo en el feed del participante.
- Aislamiento: con una cuenta normal (no staff) confirmar que nada de prueba es visible.
- Pagos con tarjeta bloqueados en torneos de prueba.

Al terminar te entrego un reporte: qué pasó, qué falló y qué arreglé.

## Detalles técnicos

- Los torneos de prueba se generan desde el Panel de Pruebas por modalidad (`seed-test-data`), marcados como de prueba y no activos, invisibles para usuarios no staff por las reglas de acceso ya aplicadas.
- Las pruebas automáticas se ejecutan con Playwright contra la app en el entorno de desarrollo, restaurando sesión de una cuenta de prueba; no se usan tarjetas ni cobros reales.
- Cada falla encontrada se corrige y se vuelve a correr el recorrido afectado hasta quedar en verde.
- Opcional a futuro: dejar un guion de pruebas guardado para volver a correrlo tras cada cambio importante.
