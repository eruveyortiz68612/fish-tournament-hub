
# Plan: Sistema de Cuentas Bancarias con Integración Open Banking

Este plan añade al módulo de finanzas la capacidad de registrar cuentas bancarias, realizar transferencias SPEI directas y descargar estados de cuenta para conciliaciones automáticas usando **Belvo** como proveedor de Open Banking.

## Resumen Funcional

El sistema permitirá:
- Dar de alta cuentas bancarias empresariales con CLABE
- Ejecutar transferencias SPEI directamente desde la app
- Sincronizar movimientos bancarios automáticamente
- Conciliar automáticamente los movimientos del banco con los registros del sistema (ingresos, gastos, pagos)

## Componentes a Desarrollar

### 1. Base de Datos

**Nueva tabla `cuentas_bancarias`:**
- `id`, `nombre` (alias de la cuenta)
- `banco` (nombre del banco)
- `clabe` (18 dígitos)
- `tipo` (CHEQUES, AHORRO)
- `saldo_actual` (último saldo conocido)
- `belvo_link_id` (conexión con Belvo)
- `ultima_sincronizacion`
- `activa` (boolean)
- Políticas RLS: Solo ADMIN/FINANZAS pueden gestionar

**Nueva tabla `movimientos_bancarios`:**
- `id`, `cuenta_bancaria_id`
- `fecha`, `concepto`, `referencia`
- `monto` (positivo=ingreso, negativo=egreso)
- `saldo`
- `belvo_transaction_id`
- `conciliado` (boolean)
- `registro_conciliado_id`, `registro_conciliado_tipo` (para vincular con ingresos/pagos/gastos)
- Políticas RLS: Solo ADMIN/FINANZAS pueden ver

**Nueva tabla `transferencias_spei`:**
- `id`, `cuenta_origen_id`
- `beneficiario_nombre`, `beneficiario_clabe`
- `monto`, `concepto`, `referencia_numerica`
- `estado` (PENDIENTE, PROCESANDO, COMPLETADA, FALLIDA)
- `belvo_payment_id`
- `created_by`, `created_at`, `executed_at`
- Políticas RLS: Solo ADMIN/FINANZAS

### 2. Backend (Edge Functions)

**`belvo-connect`:** Conectar una cuenta bancaria con Belvo
- Genera link de conexión segura
- Almacena credenciales de forma segura

**`belvo-sync-transactions`:** Sincronizar movimientos
- Obtiene transacciones del banco vía API
- Guarda en `movimientos_bancarios`
- Actualiza saldo de la cuenta

**`belvo-create-transfer`:** Crear transferencia SPEI
- Valida CLABE destino
- Envía instrucción de pago a Belvo
- Registra estado de la transferencia

**`belvo-webhook`:** Recibir notificaciones
- Actualiza estado de transferencias
- Notifica cuando hay nuevos movimientos

### 3. Frontend

**Nueva pestaña "Cuentas Bancarias":**
- Lista de cuentas registradas con saldo
- Botón para conectar nueva cuenta (abre widget de Belvo)
- Botón de sincronizar movimientos

**Formulario `CuentaBancariaForm`:**
- Campos para alias, banco, CLABE
- Integración con widget de Belvo para autenticación bancaria

**Vista de Movimientos Bancarios:**
- Tabla con fecha, concepto, monto, saldo
- Indicador de estado de conciliación
- Filtros por fecha y estado

**Panel de Conciliación Automática:**
- Algoritmo que cruza movimientos bancarios con registros del sistema
- Sugiere matches basado en monto, fecha y referencia
- Permite aprobar/rechazar sugerencias
- Muestra diferencias no conciliadas

**Formulario de Transferencia SPEI:**
- Seleccionar cuenta origen
- Datos del beneficiario (nombre, CLABE)
- Monto, concepto, referencia
- Confirmación de seguridad antes de ejecutar

### 4. Flujo de Conciliación

```text
+-------------------+     +----------------------+     +------------------+
| Movimientos       |     | Motor de             |     | Registros del    |
| Bancarios         | --> | Conciliación         | <-- | Sistema          |
| (del banco)       |     | (compara automático) |     | (ingresos/pagos) |
+-------------------+     +----------------------+     +------------------+
                                   |
                                   v
                          +------------------+
                          | Sugerencias de   |
                          | Match            |
                          +------------------+
                                   |
                                   v
                          +------------------+
                          | Usuario aprueba  |
                          | o rechaza        |
                          +------------------+
```

## Requisitos Previos

Antes de implementar, será necesario:

1. **Crear cuenta en Belvo** (belvo.com)
   - Obtener `BELVO_SECRET_ID` y `BELVO_SECRET_PASSWORD`
   - Configurar webhook URL para notificaciones

2. **Configurar secretos en el proyecto:**
   - `BELVO_SECRET_ID`
   - `BELVO_SECRET_PASSWORD`

## Secuencia de Implementación

1. Crear tablas en base de datos con migraciones
2. Configurar secretos de Belvo
3. Desarrollar edge functions para integración
4. Crear componentes de UI
5. Integrar pestaña en página de Finanzas
6. Implementar motor de conciliación automática
7. Probar flujo completo

## Detalles Técnicos

### Seguridad
- Las credenciales bancarias nunca se almacenan localmente; Belvo maneja la autenticación
- Solo usuarios con rol ADMIN o FINANZAS pueden acceder a estas funciones
- Las transferencias requieren confirmación adicional
- Se registra en audit_log cada transferencia ejecutada

### Algoritmo de Conciliación
El motor comparará:
1. **Monto exacto** (tolerancia de 0)
2. **Fecha** (±3 días)
3. **Referencia** (coincidencia parcial en concepto)

Score de confianza: Alto (3 criterios), Medio (2), Bajo (1)
Solo se auto-concilian matches con score Alto

