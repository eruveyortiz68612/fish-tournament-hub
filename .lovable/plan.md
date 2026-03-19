

# Plan: Migrar a STP directo (sin Belvo)

## Situación actual
- Ya tienes **stp-create-transfer** y **stp-webhook** funcionando para enviar transferencias SPEI y recibir notificaciones.
- Belvo solo existe como columnas en la base de datos (`belvo_link_id`, `belvo_transaction_id`, `belvo_payment_id`) y secrets. No hay código Belvo en el frontend.
- Los secrets `BELVO_SECRET_ID` y `BELVO_SECRET_PASSWORD` están configurados pero no se usan activamente.

## Lo que STP ofrece directamente
STP tiene endpoints para:
1. **Enviar transferencias** (ya implementado: `registraOrden`)
2. **Recibir notificaciones** de estado (ya implementado: `stp-webhook`)
3. **Consultar órdenes enviadas** (`consultaOrdenEnviada`)
4. **Recibir depósitos entrantes** (webhook de abonos)
5. **Consultar saldo** de la cuenta STP

## Plan de implementación

### 1. Nueva edge function: `stp-consulta-saldo`
Consulta el saldo de la cuenta STP vía su API SOAP para mostrarlo en el dashboard de finanzas.

### 2. Nueva edge function: `stp-consulta-movimientos`
Consulta las órdenes enviadas y recibidas en un rango de fechas desde STP, y sincroniza los resultados con la tabla `movimientos_bancarios`.

### 3. Mejorar `stp-webhook` para recibir abonos
Actualmente solo maneja notificaciones de transferencias salientes. Se amplía para registrar depósitos entrantes (pagos de inscripciones, patrocinadores, etc.) como movimientos bancarios automáticamente.

### 4. Limpiar referencias a Belvo
- Migración SQL: las columnas `belvo_link_id`, `belvo_transaction_id`, `belvo_payment_id` se mantienen por compatibilidad (nullable), pero se dejan de usar.
- Agregar columnas `stp_id` donde haga falta para mapear transacciones STP.

### 5. UI: Dashboard bancario con datos STP
Actualizar el módulo de finanzas para mostrar saldo y movimientos consultados directamente desde STP, con botón de sincronización manual.

### 6. Configurar secrets STP faltantes
Se necesitan 4 secrets (algunos ya pueden estar):
- `STP_EMPRESA` — nombre registrado en STP
- `STP_CUENTA_ORDENANTE` — CLABE de tu cuenta STP
- `STP_PRIVATE_KEY` — llave privada ECDSA en base64
- `STP_WSDL_URL` — URL del servicio SOAP de STP

## Archivos a crear/modificar
- `supabase/functions/stp-consulta-saldo/index.ts` (nuevo)
- `supabase/functions/stp-consulta-movimientos/index.ts` (nuevo)
- `supabase/functions/stp-webhook/index.ts` (ampliar para abonos entrantes)
- `src/components/finanzas/CuentasBancariasTab.tsx` (conectar a STP)
- `src/components/finanzas/MovimientosBancariosDialog.tsx` (sincronizar desde STP)
- Migración SQL para agregar `stp_id` a `movimientos_bancarios`

## Resultado
Conexión directa banco → app vía STP sin intermediarios. Podrás ver saldos, movimientos y hacer transferencias SPEI desde la app, todo con las APIs nativas de STP.

