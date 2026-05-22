
## Objetivo

Dar al juez una **vista previa visual del leaderboard** que mezcle capturas ya publicadas + pendientes, para que pueda verificar cómo quedarían las premiaciones antes de autorizar la publicación al público.

## Flujo de estados (sin cambios respecto al plan anterior)

```text
REPORTADO → EN_BASCULA → VALIDADO → PENDIENTE_PUBLICACION → PUBLICADO
                                          ↑__ Despublicar __|
```

- `PENDIENTE_PUBLICACION`: validada por juez, esperando autorización para salir al público.
- `PUBLICADO`: visible en leaderboard público.

## Cambios principales

### 1. Migración DB
- Agregar `'PENDIENTE_PUBLICACION'` al enum `estado_captura`.
- Política RLS `DELETE` en `leaderboard_publicado` para `JUEZ`/`ADMIN` (necesaria para despublicar).

### 2. Nueva pestaña en `/jueceo`: **"Vista previa del Leaderboard"**

Tabs en la página de juez:
- Captura / Revisión (existente)
- **Vista previa del Leaderboard** (nueva)

La pestaña muestra una tabla idéntica al leaderboard público pero **incluye capturas `PENDIENTE_PUBLICACION` junto con `PUBLICADO`**, recalcula el ranking, y distingue visualmente:

- **Badge amarillo "Pendiente"** en filas con captura no autorizada.
- **Fondo tenue amarillo** en esas filas.
- **Flecha de diff de posición** vs el ranking público actual:
  - 🟢 ▲ subió N puestos
  - 🔴 ▼ bajó N puestos
  - ⚪ ─ sin cambio
  - 🆕 NUEVO si el equipo no estaba en el público

Por cada captura pendiente listada en el detalle de un equipo:
- Badge "Pendiente de autorización"
- Botón individual **"Autorizar esta captura"** (solo JUEZ)

Arriba de la tabla:
- Contador "N capturas pendientes de autorización"
- Botón global **"Autorizar y publicar todas (N)"** (solo JUEZ)
- Botón secundario **"Refrescar"** + suscripción realtime a `capturas`

### 3. Acción "Autorizar y publicar" (por fila o global)

Transacción:
1. `UPDATE capturas SET estado='PUBLICADO' WHERE id IN (...) AND estado='PENDIENTE_PUBLICACION'`
2. `INSERT INTO leaderboard_publicado (captura_id) VALUES (...)`
3. `INSERT INTO audit_log` con:
   - `accion = 'AUTORIZAR_PUBLICACION_LEADERBOARD'`
   - `entidad = 'capturas'`
   - `entidad_id = '<id o "BATCH">'`
   - `actor_id = auth.uid()` (juez)
   - `detalles_json = { captura_ids: [...], total: N, torneo_id }`

### 4. Cambios en `CapturaReview.tsx`
- "Aprobar y publicar" deja la captura en `PENDIENTE_PUBLICACION` (no inserta en `leaderboard_publicado` todavía). Mensaje: "Enviado a cola de publicación".

### 5. Cambios en `Leaderboard.tsx` (público)
- Filtra solo `estado='PUBLICADO'` (igual que hoy, pero excluyendo explícitamente `PENDIENTE_PUBLICACION`).
- Banner discreto arriba: "⏳ N capturas pendientes de autorización del juez" (sin revelar equipo/puntos).
- `EquipoCapturasDialog`: solo capturas `PUBLICADO`.

### 6. Reversión (despublicar)
En cada fila publicada del modo juez: botón **"Despublicar"** que abre diálogo con `motivo` obligatorio, cambia estado a `PENDIENTE_PUBLICACION`, borra de `leaderboard_publicado`, registra en `audit_log` con `accion='DESPUBLICAR_CAPTURA'` y motivo.

## Detalles técnicos

- **Ubicación nuevo componente**: `src/components/jueceo/LeaderboardPreview.tsx`.
- **Lógica de ranking compartida**: extraer cálculo (suma de puntos, ordenamiento, criterios de desempate) a `src/lib/leaderboardRanking.ts` para reusar entre `Leaderboard.tsx` y `LeaderboardPreview.tsx` y garantizar consistencia.
- **Diff de posición**: calcular dos rankings (solo `PUBLICADO` vs `PUBLICADO + PENDIENTE_PUBLICACION`) y mostrar delta por `equipo_id`.
- **Realtime**: suscripción a `capturas` filtro `estado IN ('PENDIENTE_PUBLICACION','PUBLICADO')` en preview y al banner público.
- **Seguridad**: botones de autorización/despublicación condicionados por `has_role(JUEZ)` en cliente; RLS ya restringe `UPDATE capturas` a JUEZ/OPERACIONES/ADMIN.

## Fuera de alcance
- Notificaciones push/WhatsApp por autorización.
- Programación automática por horario.
- Vista previa para roles no-juez.

## Archivos a tocar
- Migración SQL (enum + RLS DELETE).
- `src/lib/leaderboardRanking.ts` (nuevo, extraer lógica).
- `src/components/jueceo/LeaderboardPreview.tsx` (nuevo).
- `src/pages/Jueceo.tsx` (agregar tab).
- `src/components/jueceo/CapturaReview.tsx` (cambiar destino a `PENDIENTE_PUBLICACION` + botón despublicar).
- `src/pages/Leaderboard.tsx` (banner pendientes + filtro estricto).
- `src/components/leaderboard/EquipoCapturasDialog.tsx` (filtro `PUBLICADO`).
