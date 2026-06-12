## Objetivo
Eliminar el error 401 al enviar push y dejar el sistema robusto frente a desajustes futuros de VAPID keys.

## Causa raíz
La VAPID public key está **hardcodeada en el cliente** (`usePushSubscription.ts`). Si no coincide *exactamente* con el par `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` del backend, el push server (WNS, FCM, APNs) responde **401**. La suscripción Windows que falla fue creada con una clave pública que no corresponde al par actual del backend.

## Pasos

### 1. Nueva edge function `get-vapid-public-key` (pública, sin JWT)
- Devuelve `{ key: Deno.env.get("VAPID_PUBLIC_KEY") }`.
- Garantiza que el cliente use **siempre** la misma clave pública que el backend usa para firmar.

### 2. Cliente lee la VAPID pública del backend
- En `usePushSubscription.ts`: quitar el hardcoded; antes de `pushManager.subscribe(...)` llamar a la edge function y usar la key devuelta.
- Cache en memoria por sesión (1 fetch por carga).

### 3. Diagnóstico de keys en la edge function `enviar-aviso-push`
- Loguear al boot: `length` y `prefix` (4 chars) de `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` — nunca el valor completo. Permite confirmar que existen y tienen forma válida.
- Si alguna falta, devolver 500 con mensaje claro en vez de intentar enviar.

### 4. Limpieza más agresiva de suscripciones inválidas
- En `enviar-aviso-push`, ampliar el `if (statusCode === 404 || 410)` para que también borre en **401 y 403** (auth mismatch ⇒ suscripción ya inservible para el par actual).
- Devolver en el response un array `eliminadas: [...endpoints]` además de `ok/fail/total`.

### 5. Mejor feedback en `AdminAvisos`
- Si `ok === 0 && fail > 0`: mostrar toast **destructive** con `"No se entregó ningún push. N suscripciones inválidas eliminadas. Pide a los usuarios re-activar notificaciones."`
- Si hay mezcla (`ok > 0 && fail > 0`): toast **warning** con desglose.

### 6. Acción manual del usuario (post-deploy)
- En tu **Windows (Edge/Chrome)** abrir `/avisos`, **desactivar** y **reactivar** el toggle de notificaciones para crear suscripción nueva firmada con la VAPID correcta.
- En tu **Android**, abrir `/avisos`, dar permiso y activar el toggle. Verificar en consola del navegador que no haya error en `subscribe push`.
- Volver a probar "Push" desde Admin Avisos: debe llegar a ambos.

## Lo que NO toco
- Las VAPID keys del backend (no las regeneraré; el cliente se alineará a ellas).
- El service worker `avisos-sw.js` (ya está correcto).
- Lógica de avisos, reacciones, audiencia.

## Detalle técnico

```text
Cliente (Android/Windows)             Edge Functions
─────────────────────────             ──────────────
1. usePushSubscription.subscribe()
   ├─ GET /get-vapid-public-key  ──► returns secret VAPID_PUBLIC_KEY
   ├─ pushManager.subscribe(key)
   └─ INSERT push_subscriptions

2. Admin → POST /enviar-aviso-push
   └─ webpush.send(sub, payload)  ──► WNS / FCM / APNs
                                       │
                              200 ok  │  401/403/404/410
                                       ▼
                              DELETE push_subscriptions
                              donde endpoint = sub.endpoint
```

## Validación
- Después de re-suscribir Windows y Android, probar el botón Push de un aviso.
- Esperado: `OK: 2 · Fallos: 0` (o el número de dispositivos activos).
- Logs de la edge function deben mostrar el prefix de las VAPID keys al bootear.
