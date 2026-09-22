# Completar el tablero: desempeño técnico y fallas de pagos e inscripciones

Hoy el panel mide sobre todo videos y errores de pantalla. Faltan dos bloques: los
indicadores técnicos de desempeño de la app y las fallas de dinero (pagos, comprobantes,
conciliación) e inscripciones.

## 1. Indicadores técnicos que se agregan

Medidos automáticamente desde el teléfono de cada usuario:

- Velocidad de apertura de la app (primera pantalla útil) y de las pantallas clave:
  inicio, clasificación, mi equipo, registrar captura, jueceo.
- Tiempo de respuesta del servidor por operación (consultas y procesos) y porcentaje
  de respuestas lentas (más de 3 segundos).
- Porcentaje de operaciones del servidor que fallan (error de permisos, tiempo agotado,
  sin conexión), separando fallas del servidor de fallas por falta de señal.
- Sesiones sin ningún error y sesiones sin pantalla congelada.
- Adopción de versión: qué porcentaje de usuarios activos trae la versión más nueva y
  cuántos siguen con copia vieja guardada en el teléfono.
- Uso sin señal: cuántas veces se trabajó offline, cuánto tardó en ponerse al día la cola
  y cuántos envíos quedaron pendientes al cerrar la app.
- Instalación: cuántos usan la app instalada y cuántos desde el navegador.

Cada uno con su meta y semáforo, igual que los actuales.

## 2. Fallas de pagos y dinero

Se registran en el momento en que ocurren, con su detalle técnico:

- Pago con tarjeta que no abre (la ventana de pago no se genera o el navegador la bloquea).
- Pago con tarjeta que sale del checkout sin confirmarse.
- Fallo al confirmar el pago al regresar de la ventana de cobro.
- Fallo al subir o guardar el comprobante de transferencia.
- Fallo al cambiar de tarjeta a transferencia.
- Fallo al comprar o mejorar pollas.
- Fallo en reembolsos, transferencias al banco y consultas de saldo.
- Fallo al enviar el correo o el WhatsApp de confirmación.

Además, un revisor diario que detecta problemas que nadie reporta:

- Cobros con tarjeta en la pasarela sin registro en el reporte de finanzas.
- Ingresos con tarjeta sin verificar contra la pasarela.
- Pagos por transferencia en revisión con más de 24 horas sin resolver.
- Pagos marcados como pendientes de confirmación que llevan días así.
- Depósitos al banco atorados (fallidos o cancelados).
- Correos rebotados o bloqueados.

## 3. Fallas de inscripción

- Inscripción que no se guarda (error del servidor, versión vieja de la app, duplicado).
- Equipo creado sin inscripción, o inscripción sin integrantes.
- Fallo al subir el permiso de pesca o el logo del equipo.
- Fallo al agregar integrantes después de inscribirse.
- Intento de inscripción con las inscripciones ya cerradas.
- Abandono: cuántos empiezan la inscripción y no la terminan, y en qué paso se caen.

## 4. Cómo se ve en Administración

El panel actual se organiza en tres secciones con su propio semáforo:

- **Desempeño técnico** — velocidad, errores, versiones, uso sin señal.
- **Dinero** — fallas de cobro, comprobantes y conciliación, con el monto involucrado.
- **Inscripciones y capturas** — dónde se traba el registro de equipos y de capturas.

La lista de incidentes gana un filtro por área (Técnico / Dinero / Inscripciones /
Capturas) y el reporte para copiar incluye ahora el equipo, el monto y la referencia de
pago cuando el incidente es de dinero.

## 5. Reporte de cierre del torneo

El reporte que te acabo de dar en el chat queda como botón fijo en el panel: "Reporte del
torneo", que lo arma solo desde la base (participación, capturas por día y especie,
rechazos y sus motivos, archivos y peso enviado, tiempos de validación, dinero y
conciliación, equipos líderes) y se puede copiar o descargar.

## Detalle técnico

- `src/lib/telemetry.ts`: nuevas funciones `trackTiming` (duración de pantalla u
  operación) y `trackInvoke` (envuelve `supabase.functions.invoke` y registra éxito,
  duración, código HTTP y cuerpo de error real leyendo `FunctionsHttpError.context`),
  más `trackQuery` para consultas lentas o con error. Se agrega el campo `area`
  (`tecnico` | `dinero` | `inscripcion` | `captura` | `jueceo`) al evento; la columna
  se añade a `app_eventos` y `app_incidentes` por migración, con índice por área.
- Puntos de enganche, sin cambiar la lógica de negocio: `Inscripcion.tsx`,
  `InscripcionPendiente.tsx`, `InscripcionSuccess.tsx`, `UpgradeSuccess.tsx`,
  `CambiarATransferencia.tsx`, `MejorarPollasModal.tsx`, `AgregarParticipanteModal.tsx`,
  `EquipoForm.tsx` (permiso/logo), `Equipos.tsx`, `RefundDialog.tsx`,
  `TransferenciaSPEIForm.tsx`, `CuentasBancariasTab.tsx`, `Finanzas.tsx`.
  En cada uno se envuelve la llamada existente; el manejo de error para el usuario no
  cambia.
- Medición de pantallas: hook `usePageTiming(nombre)` montado en las páginas clave;
  registra el tiempo hasta que la pantalla queda utilizable.
- Revisor diario: nueva función de base `detectar_incidentes_datos()` que compara
  `ingresos`, `inscripciones`, `transferencias_spei`, `reembolsos_log`, `email_send_log`
  y `equipos` contra las reglas de la sección 2 y 3, y crea o actualiza incidentes con la
  misma huella de agrupación que usa hoy el panel (sin duplicar). Se dispara desde el
  botón "Analizar ahora" del panel y queda lista para ejecutarse en automático.
- `get_app_kpis` se amplía con los nuevos indicadores (percentiles de tiempo, tasa de
  error por área, adopción de versión, abandono de inscripción) manteniendo las llaves
  actuales para no romper el tablero existente.
- `AppMonitorPanel.tsx` se reorganiza en las tres secciones y gana el filtro por área.

## Alcance

No se modifica ningún flujo de pago, inscripción, jueceo, clasificación ni finanzas: solo
se observa y se reporta. Si la telemetría falla, la app sigue funcionando igual.
