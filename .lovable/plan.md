

## Plan: Modo de Pruebas Aislado del Torneo en Producción

### Problema
Actualmente el seed-test-data borra datos de TODAS las tablas sin filtrar por torneo, lo que destruiría el torneo activo en producción. Necesitas poder probar cambios sin afectar los datos reales.

### Solución: Torneo de Prueba Aislado

Crear un "Torneo de Prueba" dedicado y modificar el panel de testing para que SOLO opere sobre ese torneo, sin tocar el torneo real.

### Cambios

#### 1. Modificar edge function `seed-test-data`
- Agregar acción `seed`: crear un torneo con nombre "🧪 TORNEO DE PRUEBA" y estado especial, junto con equipos, inscripciones, capturas y pollas ficticias vinculadas SOLO a ese torneo
- Agregar acción `clear`: borrar SOLO datos vinculados al torneo de prueba (filtrar por `torneo_id`)
- Agregar acción `verify`: contar registros SOLO del torneo de prueba
- **Nunca tocar datos de otros torneos**

#### 2. Actualizar `TestingPanel.tsx`
- Mostrar advertencia clara: "Solo afecta al torneo de prueba, los datos de producción están protegidos"
- Agregar indicador visual de qué torneo de prueba está activo
- Mostrar conteo de registros del torneo de prueba vs producción

#### 3. Estrategia para desarrollo
- **Producción** (URL publicada): los usuarios ven solo el torneo real activo, el torneo de prueba se puede ocultar con un flag `es_prueba = true`
- **Preview** (Lovable): los admins pueden usar el panel de testing libremente
- Agregar columna `es_prueba` a la tabla `torneos` para filtrar automáticamente en la UI pública
- El `AppBootstrapContext` filtrará torneos de prueba para usuarios no-admin

### Archivos a modificar
- `supabase/functions/seed-test-data/index.ts` — filtrar todo por torneo de prueba
- `src/components/admin/TestingPanel.tsx` — UI mejorada con protección visual
- `src/context/AppBootstrapContext.tsx` — filtrar torneos de prueba del contexto público
- Migración SQL — agregar columna `es_prueba` a tabla `torneos`

### Detalles técnicos
- La columna `es_prueba BOOLEAN DEFAULT false` permite que queries existentes sigan funcionando
- El seed crea el torneo de prueba con `es_prueba = true`
- El contexto global agrega `eq('es_prueba', false)` al buscar el torneo activo
- El panel admin muestra todos los torneos incluyendo los de prueba

