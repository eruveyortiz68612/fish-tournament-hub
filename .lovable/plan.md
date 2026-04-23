

## Plan

Eliminar el equipo de Paco Ruíz (no se inscribirá) y dejar a Luis Alonso Aguirre como está (su badge "Stripe sin confirmar" es comportamiento correcto).

## Acciones

### 1. Migración SQL — eliminar equipo de Paco Ruíz

```sql
-- Borrar pollas (si hubiera)
DELETE FROM inscripcion_pollas 
WHERE inscripcion_id = 'befe1ac3-5761-4e0d-9fae-7dc86c0dc600';

-- Borrar participantes
DELETE FROM participantes 
WHERE equipo_id = '8afb2a8b-5d2a-4032-95e5-c9a82629941a';

-- Borrar inscripción
DELETE FROM inscripciones 
WHERE id = 'befe1ac3-5761-4e0d-9fae-7dc86c0dc600';

-- Borrar equipo
DELETE FROM equipos 
WHERE id = '8afb2a8b-5d2a-4032-95e5-c9a82629941a';

-- Audit log
INSERT INTO audit_log (accion, entidad, entidad_id, detalles_json)
VALUES (
  'ELIMINAR_EQUIPO_NO_INSCRITO',
  'equipos',
  '8afb2a8b-5d2a-4032-95e5-c9a82629941a',
  jsonb_build_object(
    'equipo_nombre', 'Equipo Francisco Ruíz Anitua',
    'capitan', 'Francisco Ruíz Anitua',
    'email', 'pakolrd@hotmail.com',
    'motivo', 'Confirmado por administración: no se inscribirá. Inscripción nunca pagó.'
  )
);
```

Nota: NO borro el usuario de auth (`77d44182…`) por si Paco quiere inscribirse a torneos futuros.

### 2. Luis Alonso Aguirre — sin cambios

Su inscripción `2fdb7a63…` está correcta: creada al iniciar checkout, sin pago confirmado, sin referencia. El badge "Stripe sin confirmar" es informativo, no es bug. Puede reintentar desde `/inscripcion/pendiente` cuando quiera.

### 3. Verificación final

```sql
SELECT COUNT(*) FROM equipos WHERE id = '8afb2a8b-5d2a-4032-95e5-c9a82629941a'; -- 0
SELECT COUNT(*) FROM inscripciones WHERE estado_pago='PAGADO' AND metodo_pago='stripe' AND created_at::date = '2026-04-23'; -- sigue 4
```

## Resultado esperado

- Equipo de Paco Ruíz desaparece de la lista de equipos.
- Luis Alonso Aguirre sigue visible con badge "Stripe sin confirmar" (correcto).
- 4 pagos Stripe del día siguen cuadrando con Stripe.
- Sin pérdida de datos en otros equipos.

