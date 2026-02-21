
# Plan: Filtro por Torneo en el Panel Financiero

## Problema

Actualmente el panel financiero carga y mezcla toda la informacion de todos los torneos: ingresos, gastos, pagos, presupuestos, cuentas por cobrar, etc. Esto hace dificil entender la situacion financiera real de cada evento.

## Solucion

Agregar un selector de torneo en la parte superior del panel financiero que:
- Por defecto seleccione el torneo activo (no finalizado)
- Filtre TODA la informacion mostrada: tarjetas de resumen, graficos y tablas
- Permita cambiar a otros torneos para consultar historicos
- Incluya una opcion "Todos los torneos" para ver el panorama general

## Cambios

### 1. Selector de Torneo (header del panel)

Justo debajo del titulo "Panel Financiero", se agrega un selector con:
- Nombre del torneo + badge de estado (Activo / Finalizado)
- Opcion "Todos los torneos" al inicio
- Se pre-selecciona automaticamente el torneo activo al cargar

### 2. Filtrado de Datos

Todas las consultas a la base de datos se modifican para filtrar por `torneo_id` cuando hay un torneo seleccionado:

| Tabla | Campo de filtro |
|-------|----------------|
| ingresos | torneo_id |
| gastos | torneo_id |
| presupuestos | torneo_id |
| pagos | torneo_id |
| cuentas_por_cobrar | torneo_id |
| conciliaciones | torneo_id |

### 3. Tarjetas de Resumen Actualizadas

Las 6 tarjetas superiores (Ingresos, Gastos, Balance, Cuentas por Pagar, Cuentas por Cobrar, Gastos por Comprobar) mostraran los totales filtrados por el torneo seleccionado.

### 4. Graficos Actualizados

- "Ingresos vs Gastos por Torneo": cuando se filtra por un torneo especifico, muestra desglose mensual en vez de comparacion entre torneos
- "Distribucion de Gastos": filtra solo las categorias del torneo seleccionado

### 5. Componentes hijos

Los componentes `InscripcionesPendientes` y `ConciliacionAutomaticaTab` tambien recibiran el `torneoId` seleccionado como prop para filtrar sus datos internamente.

## Archivos a Modificar

| Archivo | Cambio |
|---------|--------|
| `src/pages/Finanzas.tsx` | Agregar estado `selectedTorneoId`, selector UI, pasar filtro a queries y a componentes hijos |
| `src/components/finanzas/InscripcionesPendientes.tsx` | Recibir prop `torneoId` y filtrar inscripciones |
| `src/components/finanzas/ConciliacionAutomaticaTab.tsx` | Recibir prop `torneoId` y filtrar datos |

## Detalles Tecnicos

### Estado del selector

```text
selectedTorneoId: string | "todos"
- Inicializado al ID del primer torneo donde activo=true y finalizado=false
- Si no hay torneo activo, se queda en "todos"
```

### Logica de filtrado

Al cambiar el torneo seleccionado, se vuelve a ejecutar `fetchData()` con el filtro aplicado. Las queries de Supabase agregan `.eq("torneo_id", selectedTorneoId)` cuando el valor no es "todos".

### UI del selector

Se usa el componente `Select` existente de shadcn/ui, colocado junto al titulo:

```text
Panel Financiero
Torneo: [ Torneo Marlin 2026 (Activo) v ]
```

## Secuencia de Implementacion

1. Agregar estado `selectedTorneoId` y logica de inicializacion con torneo activo
2. Agregar componente Select en el header
3. Modificar `fetchData` para aplicar filtro por torneo en todas las queries
4. Actualizar calculos de totales para usar datos filtrados
5. Actualizar graficos para reflejar datos del torneo seleccionado
6. Pasar `torneoId` como prop a componentes hijos y filtrar internamente
