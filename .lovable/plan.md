

# Bug: usuario `hernandez.joab@gmail.com` no puede inscribirse + 4 equipos huérfanos

## Diagnóstico (verificado en BD)

Usuario: `hernandez.joab@gmail.com` (creado 20-Abr 21:04)

**4 equipos huérfanos**, creados entre 00:58 y 01:02 del 21-Abr, todos con:
- `nombre = "Joab Hernandez Gomez"` (sin prefijo "Equipo ")
- `capitan = "Angel Joab Hernandez Gardeazabal"`
- 0 participantes, 0 inscripciones

El error que ve el usuario ("new row violates row-level security policy for inscripciones") es **consecuencia**, no causa raíz: la RLS de `inscripciones` exige que exista al menos un participante con `user_id = auth.uid()` en el equipo. Como los participantes nunca se insertan, el INSERT de inscripción es bloqueado.

## Causa raíz: incompatibilidad entre versión cacheada y código actual

1. **Versión vieja en cache (PWA/app instalada)**: el usuario está corriendo una versión donde `equipoNombre = juniorData.responsable.nombre` (sin prefijo "Equipo "). El responsable que escribió fue "Joab Hernandez Gomez" (puso el nombre del hijo), y luego corrigió a "Angel Joab..." → quedó capitán "Angel" pero nombre "Joab" (el hijo). Esto explica por qué el `nombre` del equipo en BD es el del hijo y no del responsable.

2. **Insert de participantes falla silenciosamente** en esa versión vieja (campos schema, `es_responsable`, `fecha_nacimiento`, etc., que se agregaron después).

3. **Lógica de reuso de huérfanos NO matchea** porque la versión actual genera `equipoNombre = "Equipo Angel Joab..."` mientras los huérfanos en BD se llaman `"Joab Hernandez Gomez"`. El filtro `eq("nombre", equipoNombre)` falla → cada reintento crea otro equipo.

4. **Resultado**: 4 equipos huérfanos y el usuario sigue bloqueado en cada intento.

## Plan de solución (dos partes)

### Parte A — Limpieza inmediata de los 4 equipos del usuario

Migración SQL: borrar los 4 equipos huérfanos de `hernandez.joab@gmail.com` (sin participantes ni inscripciones, cero riesgo). Esto deja al usuario con BD limpia para reintentar.

```sql
DELETE FROM public.equipos
WHERE id IN (
  '0505faae-1867-4546-83a6-bc9daddc5acb',
  '439f9ff7-994a-413a-88b5-4fbd52e9b537',
  '05f87ff7-21d6-417c-bf70-7f747c775199',
  '5d2e4a42-6ea4-4b7a-8c54-88b7a7b0f9c3'
);
```

### Parte B — Hacer el reuso de huérfanos más robusto (`src/pages/Inscripcion.tsx`)

El bug fundamental es que el matching de huérfanos depende de coincidencia exacta de `nombre + capitan`. Si el usuario edita cualquier campo entre intentos, o si la versión cacheada genera nombres diferentes, no se reusan.

**Cambio**: ampliar el matching para usar `email` del equipo como identificador estable del usuario (que es el campo más confiable y único por usuario), no `nombre + capitan`.

Lógica nueva:
```text
1. Buscar equipos creados <10 min con email = email_del_usuario_actual,
   sin participantes y sin inscripciones → reusar el más reciente.
2. Si no hay match por email, fallback al matching actual (nombre+capitan).
3. Si aún no hay match → crear equipo nuevo.
```

Esto significa que si el usuario reintenta con el mismo email (siempre lo hará porque viene del auth), reusamos el huérfano sin importar qué cambió en el nombre o capitán.

Adicionalmente, agregar **logging detallado** del error real cuando falle el insert de participantes (con `console.error` del objeto `participantesError` completo) para que el usuario lo vea en consola y nosotros lo veamos en próximos reportes. Hoy solo se hace `throw participantesError` sin log explícito antes.

### Parte C — Comunicación al usuario

Después de limpiar y desplegar el fix:
- El usuario debe **cerrar completamente la app/PWA y volver a abrir** para forzar carga de la nueva versión (problema reportado antes).
- Si sigue fallando, abrir directo en navegador en la URL publicada.

## Lo que NO se toca

- RLS de `inscripciones` ni `participantes` (están correctas).
- Lógica de creación JUNIOR (responsable + hijos).
- Equipos de otros usuarios.
- Pagos / Stripe / Finanzas.

## Orden de ejecución

1. Migración SQL: borrar los 4 equipos huérfanos del usuario.
2. `src/pages/Inscripcion.tsx`: mejorar matching de huérfanos por email + agregar logging de errores.
3. Avisar al usuario que cierre y vuelva a abrir la app antes de reintentar.

