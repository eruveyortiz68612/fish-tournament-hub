# Arreglar el error al subir el comprobante en "Cambiar a transferencia"

## Qué está pasando

Cuando un equipo con pago pendiente de tarjeta elige "Pagar por transferencia" y sube su foto,
aparece el error de permisos ("new row violates row level security policy") y el comprobante no se guarda.

La causa está confirmada: el almacén de comprobantes solo acepta archivos cuyo nombre empiece con
el identificador del usuario (así se guardan en la inscripción normal) o con `upgrade_` (así se guardan
los pagos de pollas). La pantalla nueva de cambio a transferencia los nombra `inscripcion_...`,
un formato que las reglas de seguridad no contemplan, por eso los rechaza.

## Qué se va a hacer

- Nombrar los archivos de esa pantalla igual que en la inscripción normal, para que pasen la regla de
  seguridad sin abrir el acceso a nadie más.
- Mantener el resto igual: hasta 5 comprobantes, la inscripción pasa a revisión con el monto sin la
  comisión de tarjeta, y Finanzas los ve todos con los botones Anterior/Siguiente (eso ya funciona).
- Si la subida vuelve a fallar, mostrar un mensaje claro en vez del texto técnico de permisos.

## Detalle técnico

- `src/components/inscripcion/CambiarATransferencia.tsx`: cambiar la ruta de subida de
  `inscripcion_${inscripcionId}_${ts}_${i}.${ext}` a `${user.id}-${ts}-${i}.${ext}`
  (obteniendo el usuario con `supabase.auth.getUser()`), que es lo que acepta la política
  `Users can upload own comprobantes` (`name like auth.uid() || '-%'`).
- Sin cambios de base de datos ni de políticas de almacenamiento.
- `ficha_url` sigue guardando las rutas separadas por coma; el visor de
  `InscripcionesPendientes.tsx` ya hace `split(",")`.
- Verificación: typecheck y prueba de la pantalla de inscripción pendiente.
