# Más capturas de prueba para el módulo de jueceo (Marlín)

Objetivo: dejar el torneo de prueba de Marlín con una cola de trabajo realista para que el juez pruebe su módulo, y entregar dos usuarios para registrar capturas desde el celular.

## Estado actual del torneo de prueba

- Equipos inscritos: Los Marlins, Delfines Azules, Barracudas (los tres con 5 pollas activas), Tiburones FC y Atunes Dorados (sin pollas), más "eruvey prueba".
- Ya hay 21 capturas, pero la mayoría están ya publicadas o sin peso ni hora; casi no queda nada pendiente por juzgar.
- Solo existe un usuario de prueba con acceso: Carlos Méndez (Los Marlins).

## Qué se va a hacer

### 1. Limpiar el ruido

Borrar las capturas viejas incoherentes (pesajes sin kilos, liberaciones con especies que no aplican, sin hora). Se conservan las seis capturas controladas del 19 de septiembre que ya sirven de referencia en las tablas.

### 2. Nuevas capturas pendientes por juzgar

Se agregan capturas nuevas repartidas en todos los estados que el juez maneja, con hora, especie, peso, largo y contorno realistas:

| Equipo | Participa en pollas | Casos que se agregan |
|---|---|---|
| Los Marlins | Sí | 1 marlín en báscula (pendiente de peso), 1 liberación reportada |
| Delfines Azules | Sí | 1 marlín reportado, 1 marlín pesado esperando autorización, 1 atún en báscula |
| Barracudas | Sí | 1 marlín pesado esperando autorización, 1 pez vela liberado reportado |
| Tiburones FC | No | 1 marlín reportado, 1 marlín pesado esperando autorización, 1 dorado en báscula |
| Atunes Dorados | No | 1 marlín reportado, 1 atún pesado esperando autorización |

Casos especiales incluidos a propósito:

- Un equipo con dos marlines pesados el mismo día (para ver dos renglones suyos en la tabla y en las pollas).
- Un marlín por debajo del mínimo de báscula, para que el juez pueda rechazarlo.
- Capturas de equipos que no compran pollas, para comprobar que suben al leaderboard general pero no a las tablas de pollas.
- Empate de kilos exacto entre dos equipos, para verificar el desempate por hora.

### 3. Dos usuarios de prueba

- Se reutiliza el capitán existente de Los Marlins (equipo con pollas).
- Se crea un segundo usuario ligado a Tiburones FC (equipo sin pollas), como participante del equipo.

Ambos se entregan por chat con su contraseña temporal al terminar.

## Detalles técnicos

- Torneo de prueba Marlín: `8eeb247f-e996-4cc3-ad52-355017f80580`.
- Las capturas se insertan vía SQL con `torneo_id` del torneo de prueba, `tipo` PESAJE/LIBERACION, `estado` en REPORTADO / EN_BASCULA / PENDIENTE_PUBLICACION, `hora_captura`, `peso_kg`, `largo_cm`, `contorno_cm`, `puntos = 0` en pesajes y puntos de C&R en liberaciones (300 marlín, 100 vela, +10 TAG).
- Segundo usuario creado con la función de alta de usuarios y vinculado en `participantes.user_id` del equipo Tiburones FC; sin rol de staff.
- No se toca ningún dato del torneo real, ni ingresos, ni Stripe, ni envíos de correo/WhatsApp.

## Fuera de alcance

- Cambios en la lógica de puntos o de las tablas (ya quedó como se acordó).
- Datos de prueba para Junior o Sábalo.
