# Ravens: quitar la polla Especies Varias no pagada

## Situación (verificada)

El equipo **Ravens** (cap. Alejandro Rosas, embarcación Chingaquedita) aparece con:

- Inscripción por **$30,000** pagada por transferencia (12 de septiembre)
- Polla **Especies Varias** por **$10,000** marcada como activa
- En Finanzas hay dos ingresos registrados: $20,000 de inscripción (14 de septiembre) y $10,000 de polla (18 de septiembre)

Pero el comprobante muestra un depósito de **solo $20,000**: la polla nunca se pagó. El equipo la seleccionó al inscribirse y quedó registrada como si estuviera cubierta.

## Cambios propuestos

1. Retirar la polla **Especies Varias** de la inscripción de Ravens, para que deje de aparecer como seleccionada y salga del listado de inscritos de esa polla.
2. Ajustar el total de la inscripción de $30,000 a **$20,000**, que es lo realmente depositado.
3. Eliminar el ingreso de $10,000 por polla registrado el 18 de septiembre, para que Finanzas cuadre con el depósito real. El ingreso de $20,000 de inscripción se conserva.
4. Dejar la inscripción como **pagada**, porque los $20,000 sí entraron.

Resultado: en la ficha del equipo desaparece el recuadro "Especies Varias - $10,000", el total dirá $20,000 y Ravens dejará de competir en esa polla.

## Si después pagan la polla

Cuando el equipo deposite los $10,000 faltantes, se le puede agregar la polla desde Finanzas con el comprobante correspondiente; no hace falta rehacer nada.

## Alcance técnico

- Cambios solo de datos en la base: eliminar la fila de `inscripcion_pollas`, actualizar `inscripciones.total` y borrar el ingreso de tipo polla.
- Sin cambios de código, pantallas ni reglas del torneo.
