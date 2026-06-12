## Eliminar capturas de sábalo de hoy (12-jun-2026)

Encontré **5 capturas PESAJE de sábalo** creadas hoy, todas en estado PUBLICADO. Todas serán eliminadas por tratarse de pruebas.

| ID | Equipo | Puntos | Hora (UTC) |
|---|---|---|---|
| f1d57bbc… | c2b4e1b7… | 185.2 | 03:54 |
| 3f221d6d… | ff2ecfca… | 65.2 | 03:53 |
| e730a950… | 38404acf… (Agustin) | 221.4 | 03:32 |
| 68df677c… | 48f64736… | 185.7 | 02:32 |
| cafa5647… | 18c4dc14… | 185.2 | 02:13 |

### Acciones

1. Borrar entradas relacionadas en `leaderboard_publicado` (referencia a estas capturas).
2. Borrar archivos asociados en `captura_media` (filas; los blobs en Storage no se tocan automáticamente).
3. Borrar las 5 filas en `capturas`.
4. Registrar en `audit_log` la eliminación masiva (acción `ELIMINAR_CAPTURAS_PRUEBA`).

### Impacto

- El leaderboard se recalcula automáticamente y estos puntos desaparecen.
- No se tocan otras especies ni capturas de días anteriores.
- Las liberaciones publicadas previamente (de días pasados) quedan intactas.

¿Procedo?
