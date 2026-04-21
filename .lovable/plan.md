

# Inscripción manual: Ruben Cruz Roman (responsable) + Ruben Cruz Vazquez (participante)

## Datos confirmados

| Campo | Valor |
|---|---|
| User ID (auth, no se toca) | `9451a5f5-4983-4ffd-bd01-d9cf8762e75c` |
| Email | `nebur748@gmail.com` |
| Responsable | Ruben Cruz Roman |
| Teléfono | 2296762042 |
| Participante (hijo) | Ruben Cruz Vazquez |
| Modalidad participación | Lancha |
| Permiso de pesca | No tienen → placeholder "PENDIENTE" + vigencia día del torneo |
| Pollas | Ninguna (no aplica para JR) |
| Método de pago | Transferencia (comprobante adjunto, folio interno #022) |
| Monto | $1,250 MXN = 125000 centavos (1 hijo × costo torneo) |
| Torneo | MDG Jr 2026 (`392210b4-287d-4933-8612-4d1f8b0ad497`) |

## Lo que se ejecutará (1 sola migración con todo)

### 1. Subir comprobante
Copio `user-uploads://image-90.png` al bucket `comprobantes/` con nombre `manual-nebur748-{timestamp}.png` y guardo la URL firmada para `inscripciones.ficha_url` y `ingresos.comprobante_url`.

### 2. Migración SQL (transaccional)

```sql
-- a) Actualizar profile (sin tocar auth)
UPDATE profiles
   SET nombre = 'Ruben Cruz Roman',
       telefono = '2296762042'
 WHERE user_id = '9451a5f5-4983-4ffd-bd01-d9cf8762e75c';

-- b) Crear equipo
INSERT INTO equipos (nombre, capitan, contacto, email, permiso_num, permiso_vigencia, estado)
VALUES ('Familia Cruz', 'Ruben Cruz Roman', '2296762042', 'nebur748@gmail.com',
        'PENDIENTE', '2026-04-25', 'activo')
RETURNING id; -- → equipo_id

-- c) Crear inscripción (PAGADO, transferencia)
INSERT INTO inscripciones (equipo_id, torneo_id, total, metodo_pago, referencia,
                           estado_pago, ficha_url, modalidad_participacion,
                           agregado_post_inscripcion)
VALUES (:equipo_id, '392210b4-287d-4933-8612-4d1f8b0ad497', 125000,
        'TRANSFERENCIA', 'Inscripción manual #022 - 19/04/26 - comprobante físico',
        'PAGADO', :comprobante_url, 'lancha', false)
RETURNING id; -- → inscripcion_id

-- d) Insertar responsable (con user_id, NO compite)
INSERT INTO participantes (equipo_id, nombre, rol_en_equipo, acepta_reglamento,
                           user_id, telefono, email, es_responsable,
                           estado_pago, inscripcion_id)
VALUES (:equipo_id, 'Ruben Cruz Roman', 'Responsable', true,
        '9451a5f5-4983-4ffd-bd01-d9cf8762e75c', '2296762042', 'nebur748@gmail.com',
        true, 'PAGADO', :inscripcion_id);

-- e) Insertar hijo participante (sin user_id, SÍ compite)
INSERT INTO participantes (equipo_id, nombre, rol_en_equipo, acepta_reglamento,
                           es_responsable, estado_pago, inscripcion_id)
VALUES (:equipo_id, 'Ruben Cruz Vazquez', 'Pescador', true,
        false, 'PAGADO', :inscripcion_id);

-- f) Registrar ingreso para finanzas
INSERT INTO ingresos (torneo_id, tipo, monto, origen, referencia, comprobante_url)
VALUES ('392210b4-287d-4933-8612-4d1f8b0ad497', 'Inscripción', 125000,
        'Familia Cruz - Ruben Cruz Roman',
        'Manual #022 - Transferencia 19/04/26',
        :comprobante_url);
```

## Resultado

- nebur748 entra con su misma contraseña → ve **Familia Cruz** en `/mi-equipo` con Ruben Cruz Vazquez marcado como Pagado.
- El hijo aparece en `/leaderboard` Junior y se le pueden registrar capturas individuales.
- Finanzas refleja $1,250 MXN como ingreso por transferencia con comprobante.
- Inscripciones queda en estado PAGADO; no necesita revisión ni aprobación adicional.

## Pendiente que el usuario haga después

- Actualizar el permiso de pesca real (en `/mi-equipo` o lo edita un admin).
- Si quieres avisarle, mandarle un mensaje para que abra la app y vea su equipo activo.

## Orden de ejecución

1. Subir el comprobante al bucket `comprobantes`.
2. Ejecutar la migración con los 6 pasos del SQL anterior (un solo bloque).
3. Verificar con `SELECT` que: equipo creado, inscripción PAGADO, 2 participantes (1 responsable + 1 pescador), ingreso registrado.
4. Confirmarte los IDs creados para tu registro.

