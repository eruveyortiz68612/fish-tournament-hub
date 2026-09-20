# El juez podrá corregir la especie al ajustar una captura

## Problema

Cuando el juez ajusta una captura ya publicada, solo puede cambiar peso, medidas, puntos y hora. No hay forma de corregir la especie. Por eso en la captura de Don Balta quedó "Marlín Azul" cuando era "Pez Vela": el juez corrigió los puntos a mano, pero la especie sigue equivocada en la clasificación.

## Cambio

En la ventana "Ajustar captura publicada" se agrega un campo **Especie**, con la misma lista controlada que usa el juez al registrar una captura a mano:

- Torneo Marlín: Marlín Azul, Pez Vela, Atún Aleta Amarilla, Dorado, Wahoo.
- Torneo Junior: la lista de especies Junior con sus puntos.
- Torneo Sábalo: se mantiene fijo en Sábalo (no se puede cambiar).

Al elegir otra especie en una liberación, los puntos se recalculan solos con las reglas vigentes (Marlín Azul 300, Pez Vela 100, TAG +10; en Junior los puntos de cada especie), y el juez puede sobreescribirlos si lo necesita.

Se mantiene todo lo que ya funciona:

- El motivo del ajuste sigue siendo obligatorio.
- El cambio queda en la bitácora indicando la especie anterior y la nueva.
- El equipo recibe el aviso en la campanita y en el celular, mencionando el cambio de especie.
- El leaderboard y las pollas se actualizan de inmediato.

## Detalles técnicos

- `src/components/jueceo/CapturaEditDialog.tsx`: nuevo estado `especie`, inicializado desde la captura; `Select` con las mismas opciones que `CapturaManualDialog.tsx` según `modalidad`; al cambiar especie en `LIBERACION` recalcular `puntos` con `getMarlinReleasePoints` / `getPuntosJunior`.
- El `update` a `capturas` incluye `especie` (normalizada con `normalizeMarlinSpecies` en Marlín) y `puntos`; `audit_log` registra `especie` en `antes` y `despues`.
- El mensaje de `notificarEquipo` indica la especie corregida.
- Sin cambios en base de datos ni en reglas de acceso.
