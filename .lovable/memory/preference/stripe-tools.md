---
name: Stripe via list_/fetch_ tools
description: Comunicarse con Stripe usando list_payment_intents/list_charges/fetch_stripe_resources, NO search_stripe_resources
type: preference
---
**Regla:** Para auditar/cuadrar Stripe contra la app, usar `stripe--list_payment_intents`, `stripe--list_charges`, `stripe--list_refunds` o `stripe--fetch_stripe_resources` por ID.

**Por qué:** El usuario ha pedido explícitamente NO usar `search_stripe_resources` — se atora pidiendo aprobación y bloquea el flujo. Las herramientas `list_` no requieren aprobación adicional.

**Cómo aplicar:** Cuando se necesite cuadrar pagos del día, listar PIs con limit alto y filtrar por fecha/metadata en código, en lugar de usar query syntax de search.
