# Indicadores explicables y capturas sin video bien contadas

## Tu pregunta, respondida

Hoy el indicador "capturas sin video" cuenta **todas** las capturas creadas dentro del rango
de fechas elegido (24 h, 7, 30 o 90 días) que no tienen ningún archivo adjunto, dividido
entre todas las capturas del mismo rango. No distingue pesaje de liberación, no excluye las
rechazadas y no se limita al torneo: incluye torneos de prueba y cualquier torneo anterior
que caiga en las fechas.

Por eso el número sale alto. En la base hay, por ejemplo, 33 pesajes publicados sin archivo
(el pesaje se valida en báscula, no necesita video) y esos hoy cuentan como falla.

Lo mismo aplica al resto de indicadores: **no están limitados al torneo**, sino al rango de
fechas del selector de arriba.

## Qué se cambia

### 1. Capturas sin video: solo liberaciones

- Cuentan solo las capturas de tipo **liberación**, válidas y rechazadas.
- Se excluyen todos los pesajes.
- Se limita al **torneo activo** (quedan fuera los torneos de prueba y los anteriores).

Se agrega además el desglose bajo el número: cuántas de esas sin video fueron rechazadas y
cuántas siguen válidas.

### 2. Todos los indicadores, limitados al torneo activo

Los indicadores que salen de datos del torneo (capturas, rechazos, tiempos del juez,
inscripciones, dinero) pasan a calcularse solo sobre el torneo activo.

Los indicadores que salen del teléfono (velocidad, errores, versiones, señal) siguen
midiéndose por rango de fechas, porque no pertenecen a un torneo; se indica así en su
explicación.

### 3. Cada indicador se puede tocar y explica su cálculo

Cada tarjeta del panel se vuelve seleccionable. Al tocarla se abre una ficha con:

- Qué mide, en una frase.
- La fórmula en palabras: qué se cuenta arriba y qué abajo.
- Qué queda fuera y por qué (por ejemplo: "los pesajes no requieren video").
- Los números reales de ese momento (arriba, abajo, resultado) y de dónde salen.
- La meta y si se está cumpliendo.

## Detalle técnico

- Migración sobre `get_app_kpis(_desde)`: se agrega parámetro opcional `_torneo_id`
  (por defecto, el torneo activo con `es_prueba = false`). Los bloques `capturas_*`,
  `validacion_*` y rechazos se filtran por `torneo_id`.
  - `capturas_total_liberacion`: liberaciones del torneo.
  - `capturas_sin_media`: liberaciones sin fila en `captura_media` y sin `media_url`,
    incluyendo rechazadas; se añaden `capturas_sin_media_rechazadas` y
    `capturas_sin_media_validas` para el desglose.
  - Se conservan las llaves actuales para no romper el panel.
- `AppMonitorPanel.tsx`: `MetaCard` recibe `explicacion` (título, fórmula, exclusiones,
  fuente) y `numeros` (numerador/denominador). Al hacer clic abre un `Dialog` con esa ficha.
  Un catálogo `EXPLICACIONES` centraliza el texto de cada indicador.
- Sin cambios en jueceo, captura, leaderboard ni finanzas: solo lectura y presentación.
