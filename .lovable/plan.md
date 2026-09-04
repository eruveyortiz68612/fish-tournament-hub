# Modo Prueba dentro de la misma app

Tu idea es correcta y es la más rápida: un torneo marcado como "prueba" que solo el staff puede ver, dentro de la misma app. Así los errores aparecen en la plataforma real y se corrigen ahí mismo, sin duplicar nada.

Hay dos cosas que conviene cuidar y que este plan resuelve:

1. Hoy el torneo de prueba **sí sería visible** para participantes: la lista de torneos es pública y varias pantallas (inicio, tabla de posiciones, pollas, inscripción, equipos) no filtran los de prueba.
2. Correos, WhatsApp y notificaciones push **sí se envían de verdad**. Las pruebas deben usar tus propios datos de contacto.

Los pagos con tarjeta quedan desactivados en modo prueba: solo transferencia simulada con comprobante y validación manual, como pediste.

## Qué vas a ver al terminar

- Un interruptor **"Modo prueba"** visible solo para staff (Admin, Finanzas, Juez, Marketing, Operaciones), con una franja de color arriba de la pantalla mientras esté activo, para que nunca confundas un torneo con otro.
- Con el modo apagado: la app funciona exactamente igual que hoy, con el torneo real.
- Con el modo encendido: toda la app (inicio, inscripción, mi equipo, pollas, capturas, jueceo, tabla de posiciones, finanzas, avisos) trabaja contra el torneo de prueba.
- Los participantes nunca ven el torneo de prueba ni sus equipos, capturas, pollas o avisos, aunque tengan el enlace.
- Un botón para **borrar todos los datos de prueba** y volver a empezar cuantas veces quieras (ya existe en el panel de administración).
- Las cifras de finanzas y la tabla de posiciones del torneo real nunca incluyen datos de prueba.

## Flujo completo que podrás ensayar

Inscripción de un equipo → subida de comprobante → validación en finanzas → compra de pollas por transferencia → registro de capturas → jueceo y publicación → tabla de posiciones → envío de avisos y notificaciones (a tus propios contactos).

## Detalles técnicos

**Base de datos**
- Reemplazar la política de lectura pública de `torneos` por: cualquiera ve `es_prueba = false`; solo staff (nueva función `is_staff(uuid)` security definer) ve `es_prueba = true`.
- Añadir a las políticas de lectura pública de `capturas`, `inscripciones`, `equipos` (vía inscripción), `leaderboard_publicado` y `avisos` la condición de que el torneo asociado no sea de prueba, salvo para staff.
- El torneo de prueba se crea con `es_prueba = true` y `activo = false` para no chocar con la regla de un solo torneo activo.

**Frontend**
- Nuevo `TestModeContext` (bandera en `localStorage`, solo activable por staff) expuesto en `AppBootstrapContext`.
- Un único helper `getTorneoActual()` que devuelve el torneo de prueba cuando el modo está activo y el torneo real cuando no; usarlo en `Index.tsx`, `Inscripcion.tsx`, `Leaderboard.tsx`, `Pollas.tsx`, `Equipos.tsx`, `Finanzas.tsx`, `Jueceo.tsx`, `MiEquipo.tsx`, `MejorarPollasModal.tsx`, `AgregarPollaManualDialog.tsx` y las herramientas MCP.
- Todas las consultas de cara al participante añaden `es_prueba = false` (hoy solo lo hacen `AppBootstrapContext` y `AgregarPollaManualDialog`).
- Interruptor + franja de aviso en el layout, visible solo con rol de staff.

**Pagos**
- En modo prueba, `MetodoPagoSelection` oculta tarjeta y deja solo transferencia; `create-checkout` y `upgrade-pollas-checkout` rechazan solicitudes de torneos de prueba.
- Las pollas de prueba siguen la misma regla ya implementada: `pendiente_revision` hasta que finanzas apruebe.

**Datos de prueba**
- Reutilizar `seed-test-data` (poblar / limpiar / verificar) y ajustar el sembrado para el flujo completo actual (modalidad, precios escalonados y pollas vigentes).

## Fuera de alcance

- No se crea un proyecto duplicado ni una segunda base de datos.
- No se configuran llaves de prueba de cobro con tarjeta.
