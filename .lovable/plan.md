## Objetivo
Permitir que **Nicolás Pérez Zepeda** acceda a la app usando las cuentas de Gabriel Castillo (con quien comparte email y teléfono en ambos equipos). Esto vincula sus dos registros de participante a los `user_id` ya existentes de Gabriel.

## Contexto encontrado en BD
| Participante | Email | Equipo | user_id actual | user_id destino (Gabriel) |
|---|---|---|---|---|
| Nicolás Pérez Zepeda (`e4946206...`) | perez.zepedaq5@gmail.com | 6e23ca25 | NULL | `604f01df-1ad8-4cac-99f6-ffdd3979277b` |
| Nicolas perez zepeda (`bc34822f...`) | perez.zepeda15@gmail.com | 7d9ad05e | NULL | `690923e8-8b1d-4dcb-aa43-f6b79ad807e5` |

## Cambios

### 1. Insert/Update de datos (no es schema, va por `insert tool`)
Dos `UPDATE` directos sobre `participantes`:

```sql
UPDATE public.participantes
   SET user_id = '604f01df-1ad8-4cac-99f6-ffdd3979277b'
 WHERE id = 'e4946206-9e77-45cc-b1ed-7d2e390a4c19';

UPDATE public.participantes
   SET user_id = '690923e8-8b1d-4dcb-aa43-f6b79ad807e5'
 WHERE id = 'bc34822f-a5d6-4db4-b2a4-976e6919aa58';
```

### 2. Verificación post-update
Query de control para confirmar que ambos registros quedaron vinculados y que Gabriel ahora "es" miembro de los dos equipos a través de los 4 registros (2 como responsable + 2 como Nicolás).

## Implicaciones que debes saber
- Cuando Gabriel inicie sesión, las RLS lo tratarán como miembro de **ambos equipos** vía los 4 registros de participante. Ya era así antes (por sus propios registros de responsable), así que no se amplía su acceso.
- "Nicolás" no tendrá login propio: usará las credenciales de Gabriel. Si en el futuro quiere cuenta separada, habrá que pedirle un email único y crear usuario nuevo.
- No se modifica auth, ni roles, ni equipos, ni capturas. Solo se rellenan dos `user_id` que estaban en `NULL`.

## Archivos / artefactos
- Sin cambios de código frontend.
- Sin migración de schema.
- Solo 2 UPDATEs vía herramienta de inserción de datos.
