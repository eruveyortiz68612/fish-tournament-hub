## Objetivo
Que el ícono de avisos (megáfono con badge) aparezca en el header para **todos** los usuarios — incluso visitantes sin sesión — y por lo tanto también en la página principal pública.

## Cambios

### 1. `src/components/Layout.tsx`
- Quitar la condición `user &&` que envuelve a `<AvisosBell />` para que se renderice siempre.
- `<NotificacionesBell />` se mantiene solo para usuarios con sesión (es personal).

### 2. `src/components/avisos/AvisosBell.tsx`
- Al hacer clic sin sesión, en lugar de `/avisos` directo, navegar igual a `/avisos` (la página ya puede mostrar avisos públicos en modo lectura).
- El badge de "no leídos" solo se muestra si hay usuario; sin sesión se ve solo el megáfono.

### 3. `src/hooks/useAvisos.ts`
- Sin cambios funcionales: ya tolera `user = null` (no carga lecturas ni reacciones). Solo asegurar que cuando no hay user, `noLeidos = 0` para que no aparezca badge falso.

### 4. `src/pages/Avisos.tsx`
- Permitir vista en modo lectura sin sesión: ocultar botones de reacciones y marcar-leído si no hay user; mostrar un aviso suave "Inicia sesión para reaccionar".

### 5. Backend — política de lectura pública (migración)
La tabla `public.avisos` hoy solo permite SELECT a `authenticated`. Para que un visitante anónimo vea el listado:

```sql
GRANT SELECT ON public.avisos TO anon;

CREATE POLICY "Anon read published global avisos"
ON public.avisos FOR SELECT TO anon
USING (estado = 'publicado'
       AND audiencia = 'global'
       AND publicar_en <= now()
       AND (expira_en IS NULL OR expira_en > now()));
```

Anónimos solo verán avisos `publicado` + `audiencia = global` vigentes. Avisos por modalidad/equipo/rol siguen siendo solo para autenticados.

`avisos_reacciones` y `avisos_lecturas` **no** reciben acceso anon (siguen privadas).

## Archivos a tocar
- `src/components/Layout.tsx`
- `src/components/avisos/AvisosBell.tsx`
- `src/pages/Avisos.tsx`
- nueva migración SQL para la política y grant en `public.avisos`

## Fuera de alcance
- No se cambia push notifications (siguen requiriendo sesión).
- No se cambia la creación/admin de avisos.
