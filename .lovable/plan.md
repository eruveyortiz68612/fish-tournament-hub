

## Plan: Migrar transferencias SPEI de Belvo a STP directo

### Contexto

STP (Sistema de Transferencias y Pagos) cobra ~$3-5 MXN por transferencia sin cuota mensual fija. Su API usa SOAP/WSDL con firma digital (llave privada ECDSA/RSA). Requiere un contrato formal con STP como Persona Moral.

### Requisitos previos (acción del usuario)

1. **Contratar con STP** — firmar contrato y obtener credenciales:
   - Cuenta CLABE STP asignada (empresa)
   - Clave de empresa (e.g. `"MIEMPRESA"`)
   - Llave privada (.pem) para firmar órdenes
   - Passphrase de la llave
2. **Proporcionar credenciales** — se almacenarán como secrets del proyecto:
   - `STP_EMPRESA` — clave de empresa
   - `STP_CUENTA_ORDENANTE` — CLABE de la cuenta STP
   - `STP_PRIVATE_KEY` — llave privada PEM (base64-encoded)
   - `STP_PASSPHRASE` — passphrase de la llave
   - `STP_WSDL_URL` — URL del WSDL (demo o producción)

### Cambios técnicos

#### 1. Nueva Edge Function: `stp-create-transfer`
- Reemplaza `belvo-create-transfer`
- Construye el XML SOAP para `registraOrden` con los campos requeridos por STP:
  - `claveRastreo`, `conceptoPago`, `cuentaBeneficiario`, `cuentaOrdenante`, `empresa`, `institucionContraparte`, `institucionOperante`, `monto`, `nombreBeneficiario`, `nombreOrdenante`, `referenciaNumerica`
- Firma la cadena original con la llave privada ECDSA
- Envía la petición SOAP al WSDL de STP
- Actualiza `transferencias_spei` con el resultado (estado PROCESANDO o ERROR)

#### 2. Nueva Edge Function: `stp-webhook`
- Endpoint para recibir notificaciones de STP sobre el estado de las transferencias
- Actualiza `transferencias_spei.estado` a COMPLETADO, DEVUELTO o ERROR según la respuesta

#### 3. Migración DB: agregar campo `stp_clave_rastreo`
- Agregar columna `stp_clave_rastreo text` a `transferencias_spei` (reemplaza `belvo_payment_id` conceptualmente)

#### 4. Actualizar `TransferenciaSPEIForm.tsx`
- Cambiar la invocación de `belvo-create-transfer` → `stp-create-transfer`
- Remover la dependencia de `belvo_link_id` para determinar si ejecutar automáticamente
- Usar la cuenta STP configurada como cuenta origen por defecto

#### 5. Actualizar `CuentasBancariasTab.tsx`
- Remover lógica de sincronización Belvo
- Simplificar el indicador de conexión (STP siempre activo si hay credenciales)

#### 6. Limpieza
- Remover o deprecar las 3 edge functions de Belvo (`belvo-connect`, `belvo-create-transfer`, `belvo-sync-transactions`)
- Remover references a `belvo_link_id` en la UI

### Flujo resultante

```text
Usuario crea transferencia en UI
  → Edge Function stp-create-transfer
    → Firma cadena con llave privada
    → SOAP registraOrden → STP
    → STP procesa SPEI en tiempo real
    → Webhook confirma estado
  → transferencias_spei.estado = COMPLETADO
```

### Complejidad principal

La API de STP usa **SOAP con firma digital ECDSA**. Deno (Edge Functions) no tiene soporte nativo de SOAP, así que se construirá el XML manualmente y se usará la crypto API de Deno para firmar. Esto es factible pero requiere implementar la generación de la cadena original y la firma según las especificaciones de STP.

### Estimación

- 4-5 archivos modificados/creados
- Se necesitan los secrets de STP antes de poder probar

