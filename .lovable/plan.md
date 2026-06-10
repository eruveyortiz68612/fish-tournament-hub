## Bug

En el leaderboard SABALO no aparece ningún equipo cuando no hay capturas (y tampoco se ven los equipos sin puntos cuando sí hay alguna captura). Causa raíz: la tabla `inscripciones` tiene RLS que exige `auth.uid() IS NOT NULL`. El leaderboard es público/anónimo, por lo que la consulta a `inscripciones` devuelve 0 filas para usuarios no logueados y `equiposMap` queda vacío.

## Fix

### 1. Nueva función `public.get_torneo_equipos_inscritos(p_torneo_id uuid)` (SECURITY DEFINER)

Devuelve los equipos con inscripción `PAGADO` para un torneo, exponiendo solo campos públicos (id, nombre, capitán, logo). Otorgar `EXECUTE` a `anon` y `authenticated`. No expone PII (email/teléfono).

```sql
CREATE OR REPLACE FUNCTION public.get_torneo_equipos_inscritos(p_torneo_id uuid)
RETURNS TABLE(id uuid, nombre text, capitan text, logo_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT DISTINCT e.id, e.nombre, e.capitan, e.logo_url
  FROM public.equipos e
  JOIN public.inscripciones i ON i.equipo_id = e.id
  WHERE i.torneo_id = p_torneo_id
    AND i.estado_pago = 'PAGADO';
$$;
GRANT EXECUTE ON FUNCTION public.get_torneo_equipos_inscritos(uuid) TO anon, authenticated;
```

### 2. `src/pages/Leaderboard.tsx`

Reemplazar la query directa a `inscripciones` en el branch SABALO por:

```ts
const { data: inscritos } = await supabase
  .rpc("get_torneo_equipos_inscritos", { p_torneo_id: selectedTorneo });
```

Y poblar `equiposMap` con cada fila (id, nombre, capitán, logo_url) en 0 puntos / 0 capturas, igual que hoy.

## Fuera de alcance

- No se cambian RLS de `inscripciones`/`equipos`.
- No se tocan JUNIOR ni MARLIN.
- No se modifica el panel "Primer Sábalo" (las capturas ya son públicas vía `leaderboard_publicado`/policies actuales).
