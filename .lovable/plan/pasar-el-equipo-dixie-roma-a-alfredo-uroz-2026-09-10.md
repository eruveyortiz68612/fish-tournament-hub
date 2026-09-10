# Pasar el equipo Dixie Roma a Alfredo Uroz

## Situación actual (verificada)

- El equipo **Dixie Roma** ya tiene como responsable a **Alfredo Uroz** con correo `auroz@megalabel.com.mx`.
- Pero ese registro está enlazado a la **cuenta de Karina** (`karinamq@gmail.com`), porque el alta se hizo desde su sesión.
- La cuenta de **auroz@megalabel.com.mx** sí existe (creada el 31 de agosto) y solo ha iniciado sesión una vez.

## Lo que se va a hacer

1. **Reasignar el equipo**: el integrante responsable "Alfredo Uroz" pasa a quedar enlazado a la cuenta `auroz@megalabel.com.mx`. Con esto, Alfredo verá el equipo en "Mi Equipo" y Karina dejará de tener acceso a Dixie Roma.
2. **Revisar** que no queden otros integrantes de Dixie Roma enlazados a la cuenta de Karina; si los hay, se desenlazan (siguen apareciendo como integrantes, pero sin acceso desde su cuenta).
3. **Contraseña temporal**: se asigna una contraseña temporal a la cuenta de Alfredo y te la entrego aquí para que se la envíes. Él podrá cambiarla después desde "Olvidé mi contraseña".

## Nota importante

Las contraseñas existentes no se pueden consultar por nadie (están cifradas), así que no es posible recuperar la que él haya usado. Lo único posible es asignar una nueva, que es lo que haremos.

## Detalles técnicos

- `UPDATE public.participantes SET user_id = '477d12c0-…' WHERE id = '79bb01f1-…'` (responsable de Dixie Roma) y limpiar cualquier otro `user_id` de Karina en integrantes de ese equipo.
- El cambio de contraseña requiere la Admin API de Auth: se despliega una función de borde temporal, protegida por rol ADMIN, que ejecuta `auth.admin.updateUserById` con la contraseña generada, se usa una sola vez y se elimina en el mismo turno.
- Verificación posterior: consultar que el equipo Dixie Roma quede asociado únicamente a la cuenta de Alfredo.
