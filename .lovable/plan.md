

## Diagnóstico

El login se congela en "Cargando..." en el teléfono porque:

1. `isOnline` arranca en `true` por defecto
2. En móvil con señal débil/intermitente, la verificación de conectividad (`checkRealConnectivity`) tarda hasta 3s, pero el formulario ya está disponible
3. Al presionar "Iniciar Sesión", como `isOnline` es `true`, entra al flujo online y llama `supabase.auth.signInWithPassword` — que **no tiene timeout** y se queda colgado indefinidamente esperando respuesta del servidor
4. El botón muestra "Cargando..." para siempre

En computadora funciona porque la conexión es estable y responde rápido.

## Solución

Agregar un timeout al intento de login online. Si no responde en 8 segundos, intentar automáticamente el flujo offline con credenciales locales.

### Cambios en `src/pages/Auth.tsx`

1. **Envolver `signInWithPassword` con `Promise.race` y un timeout de 8 segundos**
2. **Si el timeout se dispara o hay error de red**: ejecutar la misma lógica offline (comparar hash + sesión cacheada) como fallback automático
3. **Extraer la lógica de login offline a una función reutilizable** (`tryOfflineLogin`) para no duplicar código

```text
handleSignIn:
  tryOnlineLogin (con timeout 8s)
    ├─ éxito → guardar hash, navegar
    └─ timeout o error de red → tryOfflineLogin()
        ├─ hash coincide + sesión cacheada → navegar
        └─ falla → mostrar error apropiado
```

### Archivos a modificar
- `src/pages/Auth.tsx` — único archivo

