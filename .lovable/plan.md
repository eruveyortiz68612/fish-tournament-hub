# Identificar quién registró cada captura y quién subió cada video

## Lo que encontré

- Cada video/foto se guarda en una carpeta que lleva el identificador del usuario que lo subió. Con eso ya se puede saber quién subió cada archivo, incluso en capturas pasadas. Ejemplos reales de hoy:
  - Capturas manuales del juez: las subió la cuenta del juez (Jorge Miranda).
  - VeRoMar: maubarratorr22@hotmail.com. Pikilin: jarochokutz@gmail.com. HCB Santo: ecortes@intra.mx. Ravens: rikolino@me.com.
- Lo que NO existe hoy: el registro de la captura no guarda quién lo creó (la persona que llenó el formulario), y el campo de participante casi siempre está vacío.

## Plan

1. Agregar a las capturas un campo "registrado por" que guarde automáticamente el usuario que creó el registro (tanto cuando lo hace un participante como cuando lo hace el juez en captura manual).
2. Rellenar ese dato en las capturas ya existentes usando la carpeta del video (que ya identifica al que subió el archivo).
3. Mostrarlo en el control del juez: en cada captura se verá "Registrado por: nombre/correo del usuario", además del participante que se eligió en el formulario. Visible solo para juez y staff — no aparece en el leaderboard ni en vistas públicas.

## Detalles técnicos

- Migración: `ALTER TABLE capturas ADD COLUMN created_by uuid REFERENCES auth.users(id)` + backfill desde el primer segmento de `media_url` cuando coincida con un usuario existente. Sin cambios en RLS (las políticas actuales ya cubren la columna).
- `RegistrarCaptura.tsx` y `CapturaManualDialog.tsx`: incluir `created_by: user.id` al insertar.
- Panel del juez: línea "Registrado por" resolviendo el correo/nombre vía consulta del lado del staff.
- Verificación: crear una captura de prueba en el torneo de pruebas y confirmar que el dato se guarda y se muestra.
