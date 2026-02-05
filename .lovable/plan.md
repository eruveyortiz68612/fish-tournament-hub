
# Plan: Módulo de Cuentas Bancarias Propias

Este plan crea la interfaz completa para dar de alta y gestionar las cuentas bancarias corporativas desde donde se realizarán todos los pagos y transferencias SPEI.

## Problema Actual

La tabla `cuentas_bancarias` existe en la base de datos, pero no hay forma de usarla porque:
- No existe la pestaña "Cuentas Bancarias" en la página de Finanzas
- No hay formulario para dar de alta cuentas propias
- No hay componentes para ver movimientos ni hacer transferencias
- Las Edge Functions de Belvo no están creadas

## Solución

Crear la interfaz completa para gestionar cuentas bancarias corporativas con las siguientes funcionalidades:

### 1. Pestaña "Cuentas Bancarias" en Finanzas

Una nueva pestaña que mostrará:
- Lista de cuentas bancarias registradas
- Saldo actual de cada cuenta
- Estado de conexión con el banco
- Última sincronización de movimientos

### 2. Formulario para Alta de Cuentas

Permitirá registrar cuentas con:
- Nombre/Alias de la cuenta (ej: "Cuenta Principal BBVA")
- Banco (selector con bancos mexicanos)
- CLABE (18 dígitos, validado)
- Tipo de cuenta (Cheques, Ahorro)
- Saldo inicial (opcional)

### 3. Vista de Movimientos Bancarios

Para cada cuenta se podrá ver:
- Historial de movimientos (ingresos y egresos)
- Fecha, concepto, referencia, monto
- Saldo después de cada movimiento
- Estado de conciliación (si ya está cruzado con registros internos)

### 4. Formulario de Transferencia SPEI

Permitirá hacer pagos directos seleccionando:
- Cuenta origen (de la lista de cuentas propias)
- Beneficiario (del catálogo de beneficiarios guardados)
- Monto, concepto y referencia
- Confirmación de seguridad antes de ejecutar

### 5. Conciliación Automática

Panel que cruza los movimientos del banco con los registros del sistema:
- Compara montos, fechas y referencias
- Sugiere matches automáticamente
- Permite aprobar o rechazar sugerencias

## Componentes a Crear

| Archivo | Descripción |
|---------|-------------|
| `CuentasBancariasTab.tsx` | Pestaña principal con lista de cuentas |
| `CuentaBancariaForm.tsx` | Formulario para alta/edición de cuentas |
| `MovimientosBancariosDialog.tsx` | Modal con historial de movimientos |
| `TransferenciaSPEIForm.tsx` | Formulario para ejecutar transferencias |
| `ConciliacionAutomaticaTab.tsx` | Panel de conciliación automática |

## Edge Functions para Integración Bancaria

| Función | Descripción |
|---------|-------------|
| `belvo-connect` | Conectar cuenta con Open Banking |
| `belvo-sync-transactions` | Descargar estados de cuenta |
| `belvo-create-transfer` | Ejecutar transferencias SPEI |
| `belvo-webhook` | Recibir notificaciones de estado |

## Flujo de Usuario

```text
FINANZAS → CUENTAS BANCARIAS

┌─────────────────────────────────────────────────────────────┐
│  Cuentas Bancarias                    [+ Agregar Cuenta]    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ 🏦 Cuenta Principal BBVA          Saldo: $125,430.00  │ │
│  │    CLABE: ****1234  |  Cheques  |  Sincronizado: Hoy  │ │
│  │    [Ver Movimientos] [Transferir] [Editar]            │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ 🏦 Cuenta Reserva Banorte         Saldo: $50,000.00   │ │
│  │    CLABE: ****5678  |  Ahorro   |  Sincronizado: Ayer │ │
│  │    [Ver Movimientos] [Transferir] [Editar]            │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## Detalles Técnicos

### Validaciones
- CLABE: 18 dígitos con validación de dígito verificador
- Solo usuarios con rol ADMIN o FINANZAS pueden acceder
- Las CLABEs se muestran parcialmente (solo últimos 4 dígitos) por seguridad

### Integración con Belvo
- Los secretos `BELVO_SECRET_ID` y `BELVO_SECRET_PASSWORD` ya están configurados
- Se usa para autenticar con el banco y descargar movimientos automáticamente
- Permite ejecutar transferencias SPEI en tiempo real

### Montos
- Todos los montos en centavos (MXN × 100) consistente con el resto del sistema

## Secuencia de Implementación

1. Crear componente `CuentaBancariaForm` con validación de CLABE
2. Crear componente `CuentasBancariasTab` con lista y acciones
3. Agregar pestaña "Cuentas Bancarias" a Finanzas.tsx
4. Crear componente `MovimientosBancariosDialog` para ver historial
5. Crear componente `TransferenciaSPEIForm` para pagos
6. Crear Edge Functions de Belvo
7. Crear componente `ConciliacionAutomaticaTab`
8. Agregar pestaña "Conciliación" a Finanzas.tsx

