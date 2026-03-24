

## Plan: Pantalla de carga offline + fix "no hay torneos" + pregunta sobre PWA

### Problema 1: La app tarda mucho en cargar offline sin indicación visual

Cuando la app está offline, `Layout.tsx` ejecuta `bootstrapLayout` que puede tardar varios segundos cargando datos del caché. Durante ese tiempo el usuario ve la interfaz incompleta y puede navegar a páginas que aún no tienen datos.

**Solución**: Agregar un estado `bootstrapComplete` en Layout que muestre una pantalla de carga a pantalla completa con el logo y un mensaje "Cargando información..." hasta que termine. Bloquear toda navegación hasta que termine.

**Archivo**: `src/components/Layout.tsx`
- Agregar estado `const [bootstrapComplete, setBootstrapComplete] = useState(false)`
- Al final de `bootstrapLayout`, hacer `setBootstrapComplete(true)`
- Si `!bootstrapComplete`, renderizar pantalla de carga con logo, spinner y texto "Cargando información, por favor espera..."
- No renderizar `children` ni navegación hasta que `bootstrapComplete` sea `true`

---

### Problema 2: "No hay torneos activos" al registrar captura offline

En `RegistrarCaptura.tsx` línea 495: `if (!torneoActivo && isOnline)` — pero el problema es que `isOnline` empieza en `true` y la carga del torneo falla silenciosamente por red débil. Entonces `torneoActivo` queda `null` e `isOnline` sigue en `true`, mostrando el mensaje de error.

Además, `fetchUserEquipo` (línea 134) hace una segunda consulta a `torneos` independiente de `fetchTorneoActivo`, y si esa falla, navega al usuario a `/inscripcion` (línea 148).

**Solución**: 
- Agregar un estado `loadingTorneo` que sea `true` mientras se carga el torneo
- Cambiar la condición de "no hay torneos" para también considerar `loadingTorneo`
- En `fetchUserEquipo`, cuando falla la consulta de torneo, usar el `torneoActivo` ya cargado por `fetchTorneoActivo` en vez de hacer otra consulta independiente
- Quitar la navegación automática a `/inscripcion` cuando hay error de red

**Archivo**: `src/pages/RegistrarCaptura.tsx`
- Agregar `const [loadingTorneo, setLoadingTorneo] = useState(true)`
- En `fetchTorneoActivo`: `setLoadingTorneo(true)` al inicio, `setLoadingTorneo(false)` al final
- Cambiar línea 495: `if (!torneoActivo && !loadingTorneo)` — quitar la condición `isOnline` para que aplique en ambos casos
- En `fetchUserEquipo`: envolver en try-catch con fallback a caché, no navegar a `/inscripcion` si hay error de red

---

### Problema 3: ¿La app funciona en iOS y Android?

Sí. La app ya está configurada como PWA (Progressive Web App) con `vite-plugin-pwa`. Esto significa:
- **iOS**: El usuario puede instalarla desde Safari → Compartir → "Agregar a pantalla de inicio"
- **Android**: El navegador muestra automáticamente un banner para instalarla, o desde el menú → "Instalar app"

La app ya funciona en ambos sistemas operativos. No necesita publicarse en App Store ni Google Play. Cuando te preguntó si querías "bajar la app", era exactamente ese proceso de instalación como PWA.

También tienen configuración de Capacitor para una app nativa si en el futuro quieren publicar en las tiendas, pero la PWA es suficiente para el uso actual.

---

### Archivos a modificar
1. `src/components/Layout.tsx` — Pantalla de carga bloqueante
2. `src/pages/RegistrarCaptura.tsx` — Fix carga de torneo + estado loading

