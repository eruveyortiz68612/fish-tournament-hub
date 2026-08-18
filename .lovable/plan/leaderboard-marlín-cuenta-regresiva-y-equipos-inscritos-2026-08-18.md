# Leaderboard Marlín: cuenta regresiva y equipos inscritos

El leaderboard del Marlín se verá igual al del Sábalo: arriba la cuenta regresiva y, en la tabla, todos los equipos inscritos aunque aún no tengan capturas.

## 1. Cuenta regresiva (3 días)

Hoy el contador solo tiene horarios configurados para SÁBALO (2 días), por eso no aparece en Marlín. Se agrega soporte para torneos de 3 días con los horarios oficiales del Marlín 2026 (18–20 de septiembre, hora Veracruz):

- Día 1 (18 sep): inicio del torneo 6:00 am · báscula abre 12:00 pm · cierra 9:00 pm
- Día 2 (19 sep): báscula abre 8:00 am · cierra 9:00 pm
- Día 3 (20 sep): báscula abre 8:00 am · cierra 6:00 pm

Comportamiento del contador, en orden:

1. Antes del 18 a las 6:00 am: "Inicio del torneo" (días : hrs : min).
2. Entre el inicio y las 12:00 pm del día 1: "Apertura de báscula · Día 1".
3. Hasta las 9:00 pm del día 1: "Cierre de báscula · Día 1".
4. Luego "Apertura de báscula · Día 2" → "Cierre de báscula · Día 2" → "Apertura · Día 3" → "Cierre de báscula · Día 3".
5. Después del cierre final: "Báscula cerrada".

Se conserva la alerta roja en los últimos 30 minutos antes de cada cierre, y el texto aclara que se puede pescar de forma continua desde la apertura hasta el último cierre de báscula; los horarios mostrados son de báscula.

## 2. Equipos inscritos visibles

El pre-cargado de equipos con pago confirmado (que ya usa Sábalo) se aplica también a Marlín: todos los equipos inscritos aparecen en la tabla con 0 puntos y 0 capturas hasta que se les publique una captura. El orden sigue igual: por puntos y, en empate, por hora de la primera captura; los de 0 puntos quedan al final ordenados por nombre.

## Detalles técnicos

- `src/components/leaderboard/CierreBasculaCountdown.tsx`: sustituir el mapa `HORARIOS` de 2 días por una definición por modalidad con lista de hitos (inicio torneo, apertura y cierre de báscula por día). Marlín usa `fecha_inicio`, día intermedio (+1) y `fecha_fin`; Sábalo mantiene su configuración actual sin cambios visibles.
- `src/pages/Leaderboard.tsx` (~línea 267): cambiar la condición `isSabalo` por una que incluya MARLIN para el pre-seed con `get_torneo_equipos_inscritos`.

Sin cambios en la base de datos.
