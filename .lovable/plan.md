## Limpieza de capturas de prueba — solo SABALO

Borrar únicamente los registros del torneo **MDG Rey de Plata 2026 (SABALO)**. El torneo JUNIOR queda intacto.

### Alcance
Torneo: `Torneo MDG Rey de Plata 2026` (`3300e901-effc-4b1c-bb47-102e63469a84`)
- `capturas` del torneo: **4**
- `captura_media` asociadas a esas capturas
- `leaderboard_publicado` ligado a esas capturas

NO se tocan: capturas del torneo JUNIOR (171), equipos, inscripciones, pagos, participantes, pollas.

### Orden de borrado (FK)
1. `DELETE FROM leaderboard_publicado WHERE captura_id IN (SELECT id FROM capturas WHERE torneo_id = '3300e901-…')`
2. `DELETE FROM captura_media WHERE captura_id IN (SELECT id FROM capturas WHERE torneo_id = '3300e901-…')`
3. `DELETE FROM capturas WHERE torneo_id = '3300e901-…'`

### Notas
- Operación irreversible.
- Archivos físicos en el bucket `capturas` (storage) quedan huérfanos. Si quieres también limpiarlos, dilo.
- No se modifica código ni esquema.
