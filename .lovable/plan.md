

# Etiquetas "Participante" e "Invitado" en Usuarios Registrados

## Lo que cambia

En el panel de **Admin → Usuarios Registrados**, donde hoy se ve un badge gris **"Sin roles"**, en su lugar aparecerá:

- 🎣 **Participante** (azul) → si el usuario está vinculado a un equipo con inscripción **PAGADA**
- 👤 **Invitado** (gris claro) → si el usuario no tiene ninguna inscripción pagada

Los staff (ADMIN, FINANZAS, JUEZ, MARKETING, OPERACIONES) siguen mostrando sus badges de rol normales como hoy.

## Por qué etiqueta visual y no rol real en la base de datos

No vamos a meter `PARTICIPANTE` ni `INVITADO` al enum `app_role` de la DB porque:

1. Esa info **ya existe** — sale de cruzar `participantes.user_id` con `inscripciones.estado_pago='PAGADO'`. Duplicarla como rol crearía riesgo de desincronización (ej. usuario paga pero nadie le mete el rol manualmente).
2. Los roles de la DB controlan **permisos RLS** (quién puede ver finanzas, jueceo, etc.). "Participante" e "Invitado" no son permisos — son **estados del usuario**, no roles.
3. Modificar el enum `app_role` rompería todas las RLS y funciones existentes (`has_role`, políticas en 20+ tablas).
4. Mantenemos la regla de la memoria: roles van en `user_roles`, separados de datos del usuario.

## Cómo se calcula

En `src/pages/Admin.tsx`, al cargar la página, además de `profiles` y `userRoles`, traer:

```sql
SELECT DISTINCT p.user_id
FROM participantes p
JOIN inscripciones i ON i.equipo_id = p.equipo_id
WHERE p.user_id IS NOT NULL
  AND i.estado_pago = 'PAGADO'
```

Guardar el resultado como un `Set<string>` llamado `participantUserIds`.

Luego en la celda de Roles, cuando `roleRecords.length === 0`:

```tsx
{participantUserIds.has(profile.user_id) ? (
  <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-800">
    Participante
  </Badge>
) : (
  <Badge variant="outline" className="text-xs">
    Invitado
  </Badge>
)}
```

Si el usuario tiene roles staff Y además es participante, mostrar ambos: los badges de staff + un badge extra "Participante".

## Archivos que se tocan

- `src/pages/Admin.tsx` — agregar fetch de `participantUserIds` y ajustar el render de la celda Roles (líneas ~662-683).

## Lo que NO cambia

- Enum `app_role` de la DB.
- Tabla `user_roles`.
- RLS, funciones `has_role`, permisos.
- Lógica de `Layout.tsx` para mostrar links de header.
- Comportamiento del selector "Agregar Rol" — sigue igual con los 5 roles staff reales.

## Resultado visual

| Usuario | Hoy | Después |
|---|---|---|
| Karina (OPERACIONES) | `OPERACIONES` | `OPERACIONES` |
| Ruben Cruz Roman (inscrito Familia Cruz) | `Sin roles` | `Participante` |
| pruebamulti (sin inscripción pagada) | `Sin roles` | `Invitado` |
| ADMIN que también está inscrito | `ADMIN` | `ADMIN` + `Participante` |

## Orden de ejecución

1. Agregar query de `participantUserIds` al `useEffect` de carga inicial en `Admin.tsx`.
2. Reemplazar el bloque del badge "Sin roles" por la lógica condicional Participante/Invitado.
3. Verificar manualmente: que Ruben Cruz aparezca como **Participante** (acaba de quedar inscrito), que Karina siga viéndose como **OPERACIONES**, y que los demás sin inscripción digan **Invitado**.

