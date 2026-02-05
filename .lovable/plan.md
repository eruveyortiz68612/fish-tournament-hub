
# Plan: Catálogo de Cuentas Beneficiarias para Transferencias

Este plan agrega la funcionalidad de guardar cuentas bancarias de terceros (beneficiarios) a quienes se realizan transferencias frecuentes, permitiendo reutilizarlas sin tener que capturar los datos cada vez.

## Resumen del Problema Actual

Actualmente, al registrar un pago en el sistema, el usuario debe ingresar manualmente:
- Nombre del beneficiario
- CLABE o cuenta destino (campo libre, sin validación)

Esto es ineficiente cuando se hacen pagos recurrentes a los mismos proveedores o beneficiarios.

## Solución Propuesta

Crear un catálogo de "Cuentas Beneficiarias" donde se puedan:
1. Dar de alta cuentas con nombre, banco, CLABE y alias
2. Reutilizar cuentas guardadas al crear pagos o transferencias SPEI
3. Editar o desactivar cuentas que ya no se usen

## Componentes a Desarrollar

### 1. Base de Datos

**Nueva tabla `beneficiarios`:**
- `id` (UUID, primary key)
- `alias` (texto, nombre corto para identificar rápido)
- `nombre_completo` (nombre legal del beneficiario)
- `banco` (nombre del banco)
- `clabe` (18 dígitos, validado)
- `rfc` (opcional, para control fiscal)
- `email` (opcional, para notificaciones)
- `telefono` (opcional)
- `activo` (boolean, default true)
- `created_at`, `updated_at`
- `created_by` (usuario que lo creó)

**Políticas RLS:**
- Solo usuarios con rol ADMIN o FINANZAS pueden ver, crear, editar y eliminar beneficiarios

### 2. Componentes de Interfaz

**Pestaña "Beneficiarios" en Finanzas:**
- Tabla con lista de beneficiarios guardados
- Columnas: Alias, Nombre, Banco, CLABE (últimos 4 dígitos visible), Estado
- Botón para agregar nuevo beneficiario
- Acciones: Editar, Desactivar

**Formulario `BeneficiarioForm`:**
- Campo Alias (obligatorio, máx 50 caracteres)
- Campo Nombre Completo (obligatorio, máx 150 caracteres)
- Selector de Banco (lista predefinida de bancos mexicanos)
- Campo CLABE (18 dígitos, con validación de formato)
- Campos opcionales: RFC, Email, Teléfono
- Switch para activar/desactivar

**Integración con PagoForm:**
- Nuevo selector "Beneficiario guardado" al inicio del formulario
- Al seleccionar un beneficiario, se autocompletan:
  - Nombre del beneficiario
  - Cuenta destino (CLABE)
- Opción de capturar manualmente si no está en el catálogo
- Link rápido "Guardar como nuevo beneficiario" si se captura manualmente

### 3. Flujo de Usuario

```text
┌─────────────────────────────────────────────────────────────┐
│                    REGISTRAR PAGO                           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ¿A quién le pagas?                                         │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ ▼ Seleccionar beneficiario guardado                  │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │   🏦 Proveedor Hielo - BBVA ****1234                 │   │
│  │   🏦 Marina Palmira - Banorte ****5678               │   │
│  │   🏦 Combustibles Baja - Santander ****9012          │   │
│  │   ─────────────────────────────────────               │   │
│  │   ➕ Capturar manualmente                             │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  [Al seleccionar, se autocompletan los campos]             │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 4. Validaciones

**CLABE (18 dígitos):**
- Validar longitud exacta de 18 caracteres
- Solo números permitidos
- Validar dígito verificador (algoritmo estándar CLABE)

**Alias único:**
- No permitir duplicados para facilitar búsqueda

## Lista de Bancos Mexicanos

Se incluirá catálogo de los principales bancos:
- BBVA México
- Banorte
- Santander
- Citibanamex
- HSBC
- Scotiabank
- Banco Azteca
- Inbursa
- Afirme
- Banregio
- BanCoppel
- Otros (campo libre)

## Archivos a Crear/Modificar

| Archivo | Acción |
|---------|--------|
| Migración SQL para tabla `beneficiarios` | Crear |
| `src/components/finanzas/BeneficiarioForm.tsx` | Crear |
| `src/components/finanzas/BeneficiariosTab.tsx` | Crear |
| `src/components/finanzas/PagoForm.tsx` | Modificar |
| `src/pages/Finanzas.tsx` | Modificar |

## Detalles Técnicos

### Seguridad
- Las CLABEs completas solo son visibles al editar; en listados se muestran solo últimos 4 dígitos
- Solo roles ADMIN/FINANZAS tienen acceso
- Registro de auditoría para creación y modificación de beneficiarios

### Integración con Sistema Bancario
- Los beneficiarios guardados se pueden usar tanto para:
  - Pagos manuales (registro)
  - Transferencias SPEI (cuando se implemente la integración con Belvo)

### Montos
- Esta tabla no maneja montos, solo datos de las cuentas destino
- Los montos se manejan en cada transacción individual (pagos, transferencias)

## Secuencia de Implementación

1. Crear migración SQL con tabla y políticas RLS
2. Crear componente BeneficiarioForm con validación de CLABE
3. Crear componente BeneficiariosTab con tabla y acciones
4. Agregar pestaña "Beneficiarios" a Finanzas.tsx
5. Modificar PagoForm para integrar selector de beneficiarios guardados
6. Probar flujo completo: crear beneficiario → usarlo en un pago
