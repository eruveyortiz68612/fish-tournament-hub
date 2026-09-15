# Que los usuarios de prueba puedan entrar al torneo de prueba

## Qué está pasando

Los tres usuarios sí están correctamente ligados a equipos con inscripción pagada en el torneo de prueba de Marlín:

| Correo | Equipo | Inscripción |
|---|---|---|
| capitan.prueba@torneosmastersdelgolfo.com | 🧪 Los Marlins (con pollas) | Pagada |
| capitan3.prueba@torneosmastersdelgolfo.com | 🧪 Los Marlins (con pollas) | Pagada |
| capitan2.prueba@torneosmastersdelgolfo.com | 🧪 Tiburones FC (sin pollas) | Pagada |

El problema no es la inscripción: el interruptor "Modo prueba" solo aparece para el personal. Peor aún, si un usuario normal lo tuviera encendido, la app se lo apaga sola al entrar. Por eso estos usuarios ven el torneo real, donde no tienen equipo, y parece que "no están inscritos".

Las reglas de la base de datos ya permiten que un participante vea el torneo de prueba donde está inscrito; lo que falta es la parte visible de la app.

## Solución

1. Mostrar la franja de "Modo prueba" también a quien participe en algún torneo de prueba, no solo al personal.
2. Quitar el apagado automático para esos participantes (se mantiene para quien no tiene nada que ver con torneos de prueba).
3. En el selector, cada participante solo ve los torneos de prueba donde su equipo está inscrito; el personal sigue viendo los tres.
4. Si el usuario participa en un solo torneo de prueba y aún no tiene el modo encendido, dejar el interruptor listo para activarlo con un clic.

Con eso, los tres usuarios entran, encienden "Modo prueba" y pueden registrar capturas con su equipo.

## Detalles técnicos

- `src/components/TestModeBanner.tsx`: la consulta de torneos de prueba se hace para cualquier usuario autenticado (RLS ya filtra: `es_prueba = false OR is_staff() OR participa_en_torneo()`); se renderiza si `isStaff` o si la consulta devuelve al menos un torneo; el efecto que llama `setTestMode(false)` pasa a depender de "no es staff Y no participa en ningún torneo de prueba".
- Sin cambios en `src/lib/testMode.ts`, en las políticas de la base de datos ni en el torneo real.

## Verificación

Entrar con `capitan2.prueba@torneosmastersdelgolfo.com`, encender "Modo prueba", confirmar que aparece 🧪 Tiburones FC en "Mi equipo" y registrar una captura.
