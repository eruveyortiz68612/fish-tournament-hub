# Modo Prueba dentro de la misma app

Tu idea es correcta y es la más rápida: torneos marcados como "prueba" que solo el staff puede ver, dentro de la misma app. Así los errores aparecen en la plataforma real y se corrigen ahí mismo, sin duplicar nada.

**La app en producción no cambia.** Los participantes siguen viendo y usando el torneo real exactamente igual; el modo prueba solo se activa por persona (staff) y no altera nada de lo que ven los demás.

Hay dos cosas que conviene cuidar y que este plan resuelve:

1. Hoy un torneo de prueba **sí sería visible** para participantes: la lista de torneos es pública y varias pantallas (inicio, tabla de posiciones, pollas, inscripción, equipos) no filtran los de prueba.
2. Correos, WhatsApp y notificaciones push **sí se envían de verdad**. Las pruebas deben usar tus propios datos de contacto.

Los pagos con tarjeta quedan desactivados en modo prueba: solo transferencia simulada con comprobante y validación manual, como pediste.

## Los tres torneos de prueba

El sistema genera automáticamente, desde el panel de administración, un torneo de prueba por cada modalidad:

- 🧪 PRUEBA — Marlín
- 🧪 PRUEBA — Junior (niños)
- 🧪 PRUEBA — Sábalo

Se crean con un botón, cada uno con sus precios, pollas y reglas de su modalidad. Puedes borrarlos y volver a crearlos cuantas veces quieras sin tocar nada real.

## Qué vas a ver al terminar

- Un interruptor **"Modo prueba"** visible solo para staff (Admin, Finanzas, Juez, Marketing, Operaciones), con un selector para elegir cuál de los tres torneos de prueba usar, y una franja de color arriba de la pantalla mientras esté activo.
- Con el modo apagado: la app funciona exactamente igual que hoy, con el torneo real.
- Con el modo encendido: toda la app (inicio, inscripción, mi equipo, pollas, capturas, jueceo, tabla de posiciones, finanzas, avisos) trabaja contra el torneo de prueba elegido.
- Los participantes nunca ven los torneos de prueba ni sus equipos, capturas, pollas o avisos, aunque tengan el enlace.
- Un botón para **borrar los datos de prueba** (de un torneo o de todos) y volver a empezar.
- Las cifras de finanzas y la tabla de posiciones del torneo real nunca incluyen datos de prueba.

## Flujo completo que podrás ensayar en cada modalidad

Inscripción de un equipo → subida de comprobante → validación en finanzas → compra de pollas por transferencia → registro de capturas → jueceo y publicación → tabla de posiciones → envío de avisos y notificaciones (a tus propios contactos).

## Detalles técnicos

**Base de datos**
- Nueva función `is_staff(uuid)` (security definer) que devuelve verdadero para ADMIN, FINANZAS, JUEZ, MARKETING u OPERACIONES.
- Reemplazar la política de lectura pública de `torneos` por: cualquiera ve `es_prueba = false`; solo staff ve `es_prueba = true`.
- Añadir a las políticas de lectura pública de `capturas`, `inscripciones`, `equipos` (vía inscripción), `leaderboard_publicado` y `avisos` la condición de que el torneo asociado no sea de prueba, salvo para staff.
- Los torneos de prueba se crean con `es_prueba = true` y `activo = false`, para no chocar con la regla de un solo torneo activo ni afectar producción.

**Frontend**
- Nuevo `TestModeContext` (bandera + id de torneo de prueba en `localStorage`, solo activable por staff) expuesto desde `AppBootstrapContext`.
- Un único helper `getTorneoActual()` que devuelve el torneo de prueba seleccionado cuando el modo está activo y el torneo real cuando no; usarlo en `Index.tsx`, `Inscripcion.tsx`, `Leaderboard.tsx`, `Pollas.tsx`, `Equipos.tsx`, `Finanzas.tsx`, `Jueceo.tsx`, `MiEquipo.tsx`, `MejorarPollasModal.tsx`, `AgregarPollaManualDialog.tsx` y las herramientas MCP.
- Todas las consultas de cara al participante añaden `es_prueba = false` (hoy solo lo hacen `AppBootstrapContext` y `AgregarPollaManualDialog`).
- Interruptor, selector de modalidad y franja de aviso en el layout, visibles solo con rol de staff.

**Pagos**
- En modo prueba, `MetodoPagoSelection` oculta tarjeta y deja solo transferencia; `create-checkout` y `upgrade-pollas-checkout` rechazan solicitudes de torneos de prueba.
- Las pollas de prueba siguen la regla ya implementada: `pendiente_revision` hasta que finanzas apruebe.

**Datos de prueba**
- Ampliar `seed-test-data` para aceptar la modalidad (MARLIN / JUNIOR / SABALO) en poblar, limpiar y verificar, sembrando equipos, participantes, inscripciones, pollas y capturas coherentes con cada modalidad.

## Fuera de alcance

- No se crea un proyecto duplicado ni una segunda base de datos.
- No se configuran llaves de prueba de cobro con tarjeta.
