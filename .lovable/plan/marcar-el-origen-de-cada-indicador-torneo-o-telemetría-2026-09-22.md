# Marcar el origen de cada indicador: torneo o telemetría

## Cómo están hoy (revisado en el cálculo real)

### Indicadores con datos del torneo (tabla de capturas, cubren los 3 días del torneo)
- Liberaciones sin video
- Validadas en menos de 30 min
- Liberaciones que subió el juez
- Rechazos por falla o duplicado
- Rechazos por reglamento

Estos sí reflejan lo que pasó en el torneo, porque salen de las capturas guardadas, no del registro de la app.

### Indicadores que salen de la telemetría (sólo desde que se instaló el módulo, 21 de septiembre)
- Videos enviados al primer intento, Subidas completadas, Tiempo promedio de subida
- Sesiones sin ningún error, Errores por sesión, Sesiones sin pantalla rota
- Apertura de la app, Respuesta del servidor, Operaciones con falla
- Teléfonos en la versión nueva, Avisos de versión vieja, Pérdidas de señal, Uso con la app instalada
- Intentos de pago con falla, Fallas registradas en dinero
- Inscripciones terminadas, Fallas al inscribirse
- Fallas al registrar captura

Ninguno de estos tiene datos del torneo: durante el 18–20 de septiembre la app todavía no registraba nada. Lo que muestran son las pruebas y accesos posteriores.

### Mixtos
- Incidentes abiertos de dinero e Incidentes abiertos de inscripción: vienen de la lista de incidentes, que se alimenta tanto de la telemetría como del botón "Analizar ahora" (ese sí revisa datos históricos del torneo).

## Qué se cambia en el panel

1. **Etiqueta de origen en cada tarjeta**: una marca pequeña que diga "Torneo" (datos del torneo completo) o "Desde el 21 sep" (registro de la app), y "Mixto" en los dos de incidentes.
2. **Aviso al inicio de cada bloque**: en Desempeño técnico, una línea que aclare que todo ese bloque empezó a medirse el 21 de septiembre y no cubre el torneo.
3. **Ficha explicativa**: en cada indicador, la ficha ya existente agrega una línea con el periodo real que cubre y de dónde sale el dato.

## Detalles técnicos

- En `AppMonitorPanel.tsx`: nueva prop `origen: "torneo" | "telemetria" | "mixto"` en `MetaCard`, que pinta un badge con token semántico y añade la línea de origen al Dialog de la ficha. Se asigna tarjeta por tarjeta según el mapeo de arriba.
- La fecha del primer evento se toma de una consulta ligera a `app_eventos` (mínimo `created_at`) para mostrar el texto real en vez de una fecha fija.
- Sin cambios en `get_app_kpis` ni en ningún cálculo: sólo presentación.
