# Panel de Rendimiento e Incidentes

## Lo primero, con honestidad: ¿hay historial de errores?

Revisé la base de datos y el sistema actual:

- **No existe historial de errores de los teléfonos.** No hay ninguna tabla donde la app guarde fallas, bloqueos, subidas fallidas ni versiones viejas. Hoy sólo nos enteramos cuando alguien se queja.
- Sí existen registros parciales y de corta duración: los del servidor (funciones de pago, correos) que se conservan pocos días, y la tabla de envíos de correo.
- Por eso los indicadores que te di antes salieron de lo que tú reportaste y de deducir cosas de los datos (capturas sin video, capturas hechas por el juez).

Conclusión: **el historial del torneo pasado no se puede recuperar completo**. Lo que sí podemos es dejar instalado el sistema para que, de hoy en adelante, cada falla quede registrada automáticamente con su detalle técnico, y hacer un cierre del torneo pasado con lo que sí es reconstruible desde los datos.

## Qué vamos a construir

### 1. Registro automático de incidentes
La app empieza a reportar sola, sin que el usuario haga nada:
- Errores de pantalla (la app se congela o truena).
- Subidas de video: intento, avance, reintento, falla, éxito, tamaño del archivo, tiempo total.
- Rechazos del servidor y fallas de permisos.
- Pérdida de señal y trabajos que quedaron en cola.
- Versión de la app, tipo de teléfono, navegador, calidad de la conexión.
- Quién y de qué equipo (para poder llamarle al capitán).

Cada incidente queda con estado: **Nuevo / En revisión / Resuelto / Ignorado**, y se agrupan los repetidos (misma falla = un solo renglón con contador y "visto por última vez").

### 2. Tablero de rendimiento con metas
En Administración, una pestaña nueva con semáforo:

| Indicador | Meta |
|---|---|
| Subidas de video exitosas al primer intento | ≥ 90% |
| Tiempo promedio de subida | ≤ 3 min |
| Capturas sin video al llegar al juez | ≤ 5% |
| Sesiones sin ningún error | ≥ 98% |
| Teléfonos en la versión más nueva | ≥ 95% |
| Tiempo de carga de la pantalla principal | ≤ 3 s |
| Capturas validadas por el juez en menos de 30 min | ≥ 90% |
| Errores del servidor | ≤ 1% |

Con filtros por día, por equipo y por tipo de teléfono, y comparación contra la meta.

### 3. Reporte de incidentes para copiar a Lovable
Botón **"Generar reporte técnico"** en cada incidente y en el conjunto. Produce un texto listo para pegar en el chat de Lovable, con:
- Qué pasó, en qué pantalla y a qué hora.
- Equipo y usuario afectado, versión de la app, teléfono, conexión.
- El detalle técnico exacto de la falla (mensaje, traza, código del servidor, respuesta recibida).
- Cuántas veces ha ocurrido y a cuántos usuarios.
- Los pasos previos del usuario antes de la falla.

Con botón de copiar y descarga en archivo.

### 4. Análisis de incidentes y seguimiento de resueltos
- Agrupación automática por causa raíz y ranking por impacto (usuarios afectados x repeticiones).
- Marcar un incidente como **Resuelto** con nota y fecha; si vuelve a ocurrir después de resolverlo, se marca solo como **Reaparecido** y avisa.
- Vista "Resueltos" para saber qué ya se corrigió.

### 5. Cierre del torneo terminado
Reporte del torneo pasado con lo reconstruible desde la base: capturas por día y por equipo, cuántas sin video, cuántas tuvo que capturar el juez, rechazos y sus motivos, tiempos de validación, pagos y conciliación, más la bitácora de los incidentes que tú reportaste, cargados a mano una sola vez para que queden en el historial.

## Detalle técnico

- Tablas nuevas en el backend: `app_eventos` (telemetría cruda, con purga automática a 90 días), `app_incidentes` (agrupados, con estado, huella de agrupación, primera/última vez, contador) y `app_incidente_notas`.
- Permisos: el usuario sólo puede insertar sus propios eventos; sólo ADMIN/OPERACIONES pueden leer y administrar incidentes. GRANT explícito por tabla.
- Cliente: módulo `src/lib/telemetry.ts` con envío por lotes, cola en IndexedDB para que funcione sin señal, y límite de eventos por sesión. Enganchado al `ErrorBoundary`, a `uploadCaptura.ts`, a `UploadQueueContext.tsx` y al control de versión (`versionGate.ts`).
- Función de servidor `registrar-evento` para agrupar e insertar sin exponer la tabla directamente, más una vista/RPC de métricas agregadas para el tablero.
- Frontend: nueva pestaña en Administración con tablero de KPIs, lista de incidentes y detalle con generador de reporte.
- Sin cambios en jueceo, captura manual, leaderboard, pollas ni finanzas.

## Alcance

No se toca nada del flujo actual del torneo. El registro es sólo de observación y no bloquea al usuario si falla.
