

# Plan: Configurar torneo de prueba con inscripción de $1 MXN

## Objetivo
Actualizar el torneo activo para que use el precio de prueba de $1 MXN recién creado en Stripe, permitiendo probar el flujo completo de pagos reales.

## Cambios

### 1. Migración SQL
Actualizar el torneo activo para:
- `costo_inscripcion` = 100 (centavos = $1 MXN)
- `stripe_price_id` = `'price_1TCnMI2O499XIzv3NToQ0Rgm'`

```sql
UPDATE torneos 
SET costo_inscripcion = 100, 
    stripe_price_id = 'price_1TCnMI2O499XIzv3NToQ0Rgm'
WHERE activo = true;
```

### 2. Verificar precios escalonados
Si hay precios escalonados (`precios_inscripcion`) activos para el torneo, también deben actualizarse a $1 MXN con el mismo `stripe_price_id`, o desactivarse temporalmente para que no interfieran.

## Resultado
El flujo de inscripción mostrará $1 MXN y al pagar con Stripe se cobrará esa cantidad real.

## Nota importante
Una vez terminadas las pruebas, habrá que restaurar los precios originales del torneo.

