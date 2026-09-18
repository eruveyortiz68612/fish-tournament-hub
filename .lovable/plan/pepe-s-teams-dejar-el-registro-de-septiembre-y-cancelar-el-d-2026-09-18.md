# Pepe's Teams: dejar el registro de septiembre y cancelar el de agosto

El equipo aparece dos veces con el mismo capitán, José Luis Díaz Castillo: uno del 31 de agosto ($17,500, sin pollas, cuenta edificadoraconsur@gmail.com) y otro del 15 de septiembre ($80,000, con 4 pollas, cuenta chrisvf03@gmail.com). Se deja el de septiembre y se cancela el de agosto. (El equipo "Don Pepe" es otro equipo distinto y no se toca.)

## Qué se va a hacer

1. **Dejar activo el registro de septiembre**
   - Equipo con seis integrantes, inscripción pagada por $80,000 y sus cuatro pollas activas.
   - El acceso queda con la cuenta `chrisvf03@gmail.com`.

2. **Cancelar el registro de agosto**
   - Su inscripción pasa a rechazada con el motivo "Duplicado consolidado en el registro de Pepe's team del 15-sep-2026".
   - El equipo de agosto queda inactivo, para que solo aparezca un Pepe's team en el listado de equipos, leaderboard y pollas.

3. **Dejar Finanzas con un solo pago**
   - Se retira el cobro de $17,500 de agosto, dejando solo los $80,000 reales.

4. **Comprobación final**
   - Confirmar que Pepe's team aparece una sola vez como inscrito y con sus cuatro pollas.
   - Confirmar que Don Pepe y el resto de equipos quedan intactos.

## Detalles técnicos

- Se conserva: equipo `17f1cdb6-9c3f-44cc-a0aa-f8dba0381efc`, inscripción `2fea1748-c471-4ba6-938d-883a39d9a727`, ingreso `c2fece78-6cfa-4b21-b2b2-023bfc038cb4` ($80,000).
- Se cancela: inscripción `8388c455-bec7-470e-bc57-db5eddb61a17` (`estado_pago='RECHAZADO'` + `motivo_rechazo`), equipo `a1326d1b-e300-4788-bacb-c9f91012f6f6` (`estado='INACTIVO'`), y se elimina el ingreso `b632fddd-551e-41c0-affe-1849b3304d51` ($17,500).
- No se toca Stripe, ni el equipo Don Pepe, ni ningún otro registro; sin cambios de esquema ni de código.
