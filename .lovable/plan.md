

# Fix: detección de conexión debe aceptar WiFi y datos móviles por igual

## Diagnóstico

Tu sospecha es parcialmente correcta, pero el problema NO es que la app distinga entre WiFi y datos móviles — JavaScript no puede hacer esa distinción de todos modos. El problema real es **cómo verifica la conexión**, y por qué WiFi a veces falla donde datos móviles funcionan (o viceversa).

### Lo que hace hoy `checkConnectivity` en `AppBootstrapContext.tsx`

```ts
fetch(`${VITE_SUPABASE_URL}/rest/v1/`, {
  method: "HEAD",
  signal: controller.signal,  // timeout 3s
})
```

Un solo ping, a un solo host (Supabase), con timeout de **3 segundos**. Si ese host específico tarda más de 3s en responder — porque tu WiFi tiene DNS lento, porque hay un portal cautivo, porque Supabase está saturado en esa región, o porque el WiFi del hotel solo permite ciertos puertos — la app declara "offline" aunque tengas internet perfecto para todo lo demás.

**Casos reales donde esto falla**:
- WiFi de hotel/restaurante con portal cautivo (te pide login antes de navegar) → el HEAD a Supabase regresa 200 pero con HTML de portal, o se cuelga
- WiFi corporativo que bloquea ciertos dominios
- WiFi muy congestionado donde el primer paquete tarda 4s
- Datos móviles Telcel rurales con 3s+ de latencia inicial
- Cambio de WiFi → datos justo durante el bootstrap

JavaScript en navegador/WebView **no tiene API** para preguntar "¿estás en WiFi o en datos?" — solo tiene `navigator.onLine` (bool) y `navigator.connection.effectiveType` (lento/rápido, no siempre disponible). Así que no podemos "elegir" la red, pero sí podemos hacer la detección **mucho más tolerante a cualquiera de las dos**.

## Solución

### 1. Multi-endpoint con "el primero que conteste gana"

En lugar de pingear solo Supabase, pingear **3 endpoints en paralelo** y declarar online si **cualquiera** responde:

- `${VITE_SUPABASE_URL}/rest/v1/` (Supabase — el que importa para que la app funcione)
- `https://www.gstatic.com/generate_204` (Google — endpoint diseñado exactamente para esto, súper rápido, lo usa Android)
- `https://www.cloudflare.com/cdn-cgi/trace` (Cloudflare — alternativa cuando Google está bloqueado)

Si Supabase contesta → online y todo bien.
Si Google contesta pero Supabase no → online pero Supabase caído (mostrar mensaje específico, no "modo offline").
Si nada contesta → realmente offline.

### 2. Timeout más largo y con reintento

- Subir timeout de 3s → **8s** por endpoint.
- Si los 3 fallan en el primer intento, **reintentar 1 vez** antes de declarar offline.

### 3. Confiar en `navigator.onLine` como override positivo

Si los pings fallan PERO `navigator.onLine === true`, intentar de todos modos `supabase.auth.getSession()` (que ya tiene su propio timeout de 5s en el bootstrap actual). Si la sesión carga, estamos online de verdad. Solo caemos a cache si TODO falla.

### 4. Reaccionar a cambios de red en vivo

Hoy la app escucha `online`/`offline` events del navegador, pero solo actualiza un flag — no re-ejecuta el bootstrap. Cambio:

- Cuando estamos en modo cache y el navegador dispara evento `online` (cambió de datos a WiFi, o WiFi se reconectó), **re-correr `runBootstrap()` automáticamente** sin que el usuario haga nada.
- También escuchar `navigator.connection.change` (cuando está disponible) para detectar cambio de tipo de conexión.

### 5. Diagnóstico visible en pantalla atorada

En la pantalla de loading, debajo de "Mostrando datos guardados localmente", agregar una línea de diagnóstico:

```
Estado de red:
  ✓ Internet (WiFi/datos)     ← navigator.onLine
  ✗ Servidor de la app        ← Supabase ping
  
La conexión funciona pero no podemos contactar el servidor.
[ Reintentar ]
```

Así el usuario sabe SI tiene internet (y de qué tipo aproximado) y QUÉ está fallando exactamente.

## Archivos que se tocan

| Archivo | Cambio |
|---|---|
| `src/context/AppBootstrapContext.tsx` | Reescribir `checkConnectivity` con multi-endpoint + timeout 8s + retry. Agregar fallback a `getSession`. Agregar listener para re-bootstrap en `online` event. Mostrar diagnóstico en loading screen. |
| `src/hooks/useOffline.ts` | Misma lógica multi-endpoint en el rechequeo periódico. Disparar re-bootstrap (no solo flag) cuando vuelve la red. |

## Lo que NO cambia

- Cache de capturas pendientes — siguen intactas.
- Sincronización en background.
- Login offline.
- No se pide ningún permiso nuevo a Android/iOS — sigue siendo todo desde el WebView con APIs estándar de navegador.

## Resultado esperado

- WiFi lento, WiFi con portal, datos móviles 3G en zona mala → la app espera más, prueba 3 hosts, y entra normal.
- Si Supabase está caído pero internet existe → mensaje claro "servidor no disponible" en vez de "modo offline".
- Si pasas de datos a WiFi (o al revés) → la app se reconecta sola sin que cierres y reabras.
- Casos como el tuyo (Huawei con datos pero atorado en cache) deberían dejar de pasar.

## Aclaración sobre WiFi vs datos

No es técnicamente posible "elegir" entre WiFi y datos desde el código JS — eso lo decide el sistema operativo según cuál esté activa. Lo que SÍ podemos garantizar es que la app **funcione igual de bien** con cualquiera de las dos, sin asumir que una es más rápida o más confiable que la otra. Con este fix, cualquier red que tenga salida a internet — WiFi de casa, datos Telcel, WiFi de hotel, hotspot del celular — debería servir.

