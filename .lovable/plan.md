# Pollas: el contador de equipos inscritos está correcto

Revisión de los datos actuales del torneo Marlín Azul:

- Solo un equipo tiene el pago confirmado: BIG BOSS, con un total de $17,500 (únicamente la inscripción al torneo).
- Ese equipo no tiene ninguna polla contratada.
- Los otros equipos con pollas seleccionadas siguen en estado Pendiente de pago o Rechazado, por lo que no cuentan.

Por eso las pollas muestran 0 equipos: el contador considera solo equipos con pago confirmado que además pagaron esa polla.

## Decisión

Se mantiene el comportamiento actual: cada polla muestra únicamente a los equipos que pagaron esa polla. No hay cambios de código.

## Si quieres que aparezca BIG BOSS en alguna polla

Habría que registrarle la polla correspondiente (con su aporte) desde el módulo de Finanzas, con la opción de agregar polla manual. En cuanto se registre, aparecerá de inmediato en el ranking y en el conteo.
