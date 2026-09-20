# Permitir liberaciones aunque el equipo no tenga la polla C&R

Todos los participantes inscritos podrán registrar liberaciones en Marlín, tengan o no comprada la polla de liberaciones. El juez también podrá registrarlas para cualquier equipo inscrito.

## Cambios

- En **Registrar captura**, mantener siempre disponible la opción **Liberación** y retirar el aviso que obliga a comprar la polla C&R.
- En la captura manual del **juez**, mantener siempre disponible **Liberación** y retirar la validación de compra de la polla.
- Quitar en la base de datos el bloqueo que actualmente rechaza una liberación cuando el equipo no tiene activa la polla C&R. Esto también permitirá que las capturas guardadas sin señal se sincronicen correctamente.
- Eliminar la consulta auxiliar usada únicamente para este bloqueo, si ya no tiene otros usos.

## Regla que se conserva

La compra de la polla C&R seguirá determinando quién participa y puede ganar **esa polla**. Permitir registrar una liberación no inscribirá automáticamente al equipo ni modificará sus pagos o pollas compradas.

Las liberaciones conservarán las puntuaciones vigentes: Marlín Azul 300 puntos, Pez Vela 100 puntos y TAG +10.

## Verificación

- Probar como participante de un equipo sin C&R que puede elegir Liberación y registrarla.
- Probar como juez que puede registrar una liberación para ese mismo equipo.
- Confirmar que un equipo sin C&R no aparece como inscrito ni compite por premios dentro de esa polla.
- Revisar que equipos con C&R, pesajes, modo sin señal y sincronización sigan funcionando igual.
- Validar tipos y confirmar que la app compile sin errores.
