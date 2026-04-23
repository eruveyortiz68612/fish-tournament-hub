
## Objetivo

Restaurar el flujo de cobro para que la revisión use exactamente la misma ruta que usa la app, y regresar la integración Stripe a un patrón que ya existe en el proyecto y que es más estable.

## Diagnóstico

Sí: idealmente la auditoría debe entrar igual que la app. Y en este caso eso confirma que el problema es nuevo en la propia integración, no solo en el cuadre.

Hoy la app principal de inscripción usa un flujo distinto al patrón estable que todavía existe en `upgrade-pollas-checkout`:

```text
Flujo estable que aún existe:
frontend -> create checkout session -> Stripe -> success page -> verificar pago

Flujo actual de inscripción normal:
frontend -> create-checkout
           -> busca sessions con search()
           -> guarda cs_* en referencia
           -> webhook intenta convertir a pi_*
           -> fallback verificar-pago
```

Las diferencias que apuntan a la regresión reciente son:

1. `create-checkout` ahora usa `checkout.sessions.search(...)`.
   - Eso no formaba parte del patrón simple/estable.
   - Ya hay evidencia en comentarios del propio archivo de que este cambio causó `parameter_unknown`.

2. `create-checkout` guarda `session.id` (`cs_*`) en `inscripciones.referencia` antes de que el pago exista.
   - Eso mezcla “sesión abierta” con “pago confirmado”.
   - Después obliga a normalizar `cs_* -> pi_*` con lógica extra.

3. `stripe-webhook` usa una condición `.or(...)` sobre `estado_pago` y `referencia`.
   - Ese patrón ya provocó el error `column inscripciones.estado_pago does not exist`.
   - `verificar-pago` ya fue corregido para evitar justo ese problema, pero el webhook todavía conserva la versión frágil.

4. `stripe-reconciliar-pendientes` también depende de `checkout.sessions.search(...)`.
   - O sea, el mismo cambio riesgoso se replicó al flujo de recuperación.

## Qué voy a restaurar

### 1. Regresar `create-checkout` al patrón simple y estable
Tomar como referencia el comportamiento de `upgrade-pollas-checkout`:

- autenticar usuario
- localizar customer por email
- crear checkout session directamente
- devolver `url` y `sessionId`
- no hacer búsqueda previa con `checkout.sessions.search`
- no depender de un query DSL de Stripe para idempotencia

Resultado esperado:
- la app volverá a “entrar” a Stripe de forma directa, como antes
- desaparece la fuente del `parameter_unknown`

### 2. Dejar de usar `inscripciones.referencia` para guardar `cs_*` provisional
Cambiar el contrato funcional:

- `referencia` debe representar el pago confirmado (`pi_*`) o quedar vacía mientras no se confirme
- no guardar `session.id` al crear checkout
- la sesión de checkout sigue viajando por URL (`session_id`) al success page, como ya hace la app

Resultado esperado:
- se elimina la ambigüedad entre sesión abierta y pago real
- deja de ser necesaria la “normalización” posterior de `cs_*` a `pi_*`

### 3. Alinear `stripe-webhook` con la lógica segura que ya tiene `verificar-pago`
Reemplazar la actualización frágil por el mismo patrón robusto:

- leer inscripción actual
- decidir si necesita update
- actualizar solo si hace falta
- registrar ingreso con upsert idempotente

También mantener logging útil por evento.

Resultado esperado:
- el webhook ya no fallará por el parser del `.or(...)`
- webhook y fallback usarán la misma regla de sincronización

### 4. Simplificar `stripe-reconciliar-pendientes`
Quitar dependencia de `checkout.sessions.search(...)` y reconciliar con rutas más seguras:

- si existe `session_id` en el retorno reciente o en registros trazables, verificar por `retrieve`
- para pagos ya confirmados en Stripe pero no aterrizados en app, cruzar usando Payment Intents listados y metadata
- actualizar inscripción a `PAGADO` y crear ingreso idempotente
- eliminar la suposición de que `referencia` puede venir como `cs_*` en estado final

Resultado esperado:
- la recuperación de pagos pendientes deja de depender del mismo mecanismo que introdujo la regresión

### 5. Validar el flujo exactamente como lo usa la app
Haré la validación sobre el camino real:

1. inscripción desde UI
2. `create-checkout`
3. apertura de Stripe
4. pago exitoso
5. regreso a `/inscripcion/success`
6. `verificar-pago`
7. confirmación en `inscripciones.estado_pago = PAGADO`
8. `referencia = pi_*`
9. `ingresos` creado una sola vez

Y además:
- revisar webhook logs para confirmar que también procesa sin error
- probar reintento desde `InscripcionPendiente`
- revisar reenvío de link desde admin en `Equipos`

## Archivos a intervenir

- `supabase/functions/create-checkout/index.ts`
- `supabase/functions/stripe-webhook/index.ts`
- `supabase/functions/stripe-reconciliar-pendientes/index.ts`
- `supabase/functions/verificar-pago/index.ts` (solo para alinear o reutilizar helpers/lógica)
- opcionalmente `src/components/admin/StripeReconcilePanel.tsx` si cambia el resumen esperado de conciliación

## Referencia funcional ya existente dentro del proyecto

El patrón “anterior/estable” todavía vive en estos archivos y se usará como base:

- `supabase/functions/upgrade-pollas-checkout/index.ts`
- `supabase/functions/verificar-upgrade-pago/index.ts`

Ese flujo ya demuestra el comportamiento que conviene recuperar:
- checkout directo
- sin `search()`
- sin guardar `cs_*` como referencia final
- verificación posterior usando la sesión devuelta por Stripe

## Resultado esperado

Al terminar:

- la app volverá a comunicarse con Stripe por una ruta simple y equivalente a la que antes funcionaba
- dejarán de aparecer errores por `search()` o por parámetros inválidos
- `referencia` volverá a representar el pago real y no una sesión temporal
- webhook y success page quedarán alineados
- el cuadre app vs Stripe será verificable sobre el mismo flujo que usa el usuario real

## Detalle técnico

El cambio más importante no es “ajustar el cuadre”, sino revertir la complejidad agregada recientemente:

```text
Antes estable:
crear sesión -> pagar -> verificar -> guardar PI

Ahora roto:
buscar sesión -> reutilizar -> guardar CS -> webhook normaliza -> fallback corrige
```

La implementación debe regresar al primer modelo y dejar el segundo solo como antecedente a remover.
