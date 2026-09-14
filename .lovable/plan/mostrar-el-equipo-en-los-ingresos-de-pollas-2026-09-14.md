# Mostrar el equipo en los ingresos de pollas

## Qué pasa hoy (confirmado)

En el reporte de ingresos de Finanzas, la columna "Equipo" solo se llena para los ingresos de tipo inscripción. El código busca el nombre del equipo únicamente para los renglones con tipo `inscripcion`; los renglones de pollas se quedan en blanco ("—"), aunque el nombre del equipo sí aparece dentro del texto de "Origen" (por ejemplo "Polla Marlín Azul Media - PEÑASCO").

Además, los renglones de pollas guardan referencias de dos formas distintas:
- Pollas registradas en la app: la referencia es el identificador de la participación en la polla.
- Pollas cobradas con tarjeta: la referencia es el folio del pago de Stripe.

Ninguna de las dos se estaba usando para llegar al equipo.

## Solución

1. Para los ingresos de pollas cuya referencia es una participación en polla: seguir la cadena participación → inscripción → equipo y mostrar el nombre real del equipo (en Junior, el nombre del participante, igual que hoy con las inscripciones).
2. Para los ingresos de pollas cobrados con tarjeta (referencia de Stripe): identificar el equipo a partir de la inscripción ligada a esa compra, para que también muestren el equipo.
3. Si aun así no se puede resolver, usar como respaldo el nombre que ya viene al final del texto de "Origen" en vez de dejar el guion.
4. Verificar en el reporte que los renglones de PEÑASCO, Quimera y Great Escape muestren su equipo.

## Detalles técnicos

- `src/pages/Finanzas.tsx`: ampliar el bloque que arma `ingresoEquipoMap`. Hoy filtra `tipo === "inscripcion"`. Se agrega:
  - consulta a `inscripcion_pollas` por `id in (refs UUID de tipo polla)` con `inscripciones(equipo_id, torneo_id, equipos(nombre), torneos(modalidad))`;
  - para refs que empiezan con `pi_`, resolver vía la inscripción asociada al pago (buscando en `inscripciones.referencia` y, si no, usando el respaldo por texto de origen);
  - reutilizar la lógica existente de `participantesPorEquipo` para modalidad JUNIOR.
- Sin cambios de base de datos ni de funciones de servidor; es solo presentación del reporte.
