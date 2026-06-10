## Objetivo

Quitar la pantalla en blanco causada por `useAppBootstrap must be used within AppBootstrapProvider`, sin tocar nada de la PWA / service worker (que ya está funcionando bien).

## Diagnóstico

El error viene del hook `useAppBootstrap` lanzando `throw` cuando el contexto es `null`. Esto pasa en dos escenarios reales en este proyecto:

1. **HMR durante desarrollo / preview**: cada edición de `AppBootstrapContext.tsx` recrea el objeto `Context`. Componentes hijos en el árbol pueden mantener por un tick una referencia al Context viejo → `useContext` devuelve `null` → el `throw` rompe todo el árbol y React muestra pantalla en blanco.
2. **Recuperación de error concurrente** (el `recoverFromConcurrentError` que aparece en el stack): React reintenta el render del árbol; si en ese reintento un hijo se evalúa antes que el provider monte su valor, vuelve a tirar y queda en blanco.

La estructura ya es correcta (`AppBootstrapProvider` envuelve `<Routes>` en `App.tsx`), no hay dependencia circular y no se usa `useAppBootstrap` fuera del provider. El problema es la **fragilidad del `throw`**, no el árbol.

La PWA, el SW, `main.tsx`, `appReset.ts` y la lógica de desligar identidad (`?unlinkUser=1`, `clearLocalIdentity`, mismatch de build) **no se tocan**.

## Cambios propuestos

### 1. `src/context/AppBootstrapContext.tsx` — hook tolerante

Reemplazar el `throw` por un valor por defecto seguro que mantiene la app renderizando mientras el provider termina de montar (mismo "shape" que `BootstrapState` en fase `initializing`). Los componentes que ya manejan `phase !== "ready"` o `user === null` siguen funcionando igual.

```ts
const FALLBACK: AppBootstrapContextValue = {
  phase: "initializing",
  user: null, profile: null, roles: [],
  hasInscription: false,
  torneoActivo: null, torneoModalidad: null,
  isOnline: true, connectivityChecked: false, usedCache: false,
  hasInternet: true, serverReachable: true,
  refreshUser: async () => {},
  signOut: async () => {},
  isStaff: false,
  hasRole: () => false,
  offline: { /* no-op shims que ya existen como tipo */ } as any,
};

export function useAppBootstrap() {
  const ctx = useContext(AppBootstrapContext);
  if (!ctx) {
    if (import.meta.env.DEV) console.warn("[useAppBootstrap] ctx null — fallback");
    return FALLBACK;
  }
  return ctx;
}
```

Además, agregar `// @refresh reset` al top del archivo para que HMR reinicie el módulo limpio en lugar de mantener Context viejos.

### 2. Verificación

- Reload duro del preview (`Cmd+Shift+R`) y confirmar que `Index` ya no se queda en blanco aún si HMR vuelve a recargar el contexto.
- Probar `?unlinkUser=1` para confirmar que el flujo de desligar identidad sigue intacto.
- Confirmar que `signOut` real (botón) sigue limpiando como antes (no cambia su implementación).

## Qué NO se cambia

- `src/main.tsx` (registro de SW, detección de mismatch de build, auto-reset).
- `src/lib/appReset.ts` y `src/lib/offlineDB.ts`.
- `index.html`, `vite.config.ts`, `sw.js`, manifest, ni cualquier flujo PWA.
- Estructura de `App.tsx` (sigue con `AppBootstrapProvider` envolviendo `Routes`).

## Resultado esperado

La pantalla en blanco desaparece de inmediato y deja de aparecer al hacer push de cambios, sin tocar la PWA. Si el provider tarda un tick, los componentes muestran su UI normal de "cargando / sin usuario" en vez de romper todo el árbol.