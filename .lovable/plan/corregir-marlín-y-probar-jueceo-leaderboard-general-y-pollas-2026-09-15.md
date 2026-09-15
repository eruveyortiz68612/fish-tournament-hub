# Corregir Marlín y probar jueceo, leaderboard general y pollas

## Hallazgos confirmados

- La captura pesada de **Los Marlins** tiene 150 kg y 0 puntos, lo cual es correcto: un pesaje no genera puntos. No aparece en el leaderboard porque su especie quedó guardada como `marlin`, mientras la clasificación solo reconoce **Marlín Azul**.
- La vista previa de jueceo todavía agrupa todas las capturas por equipo y suma la columna de puntos, mezclando pesajes, especies varias y liberaciones. Por eso muestra 630, 366 y 301 puntos aunque el leaderboard general de Marlín debe ordenarse únicamente por kilos.
- Las capturas en estado pendiente no llegan al leaderboard general ni a las pollas hasta que el juez las autoriza para publicación.
- En el torneo de prueba, Los Marlins y Delfines Azules están pagados; Barracudas está en revisión. Ninguno de esos tres tiene participación activa en pollas.

## Cambios

### 1. Unificar la clasificación de Marlín

- Crear una sola regla compartida para reconocer y normalizar **Marlín Azul**, incluyendo variantes existentes como `marlin`, `marlin azul`, `marlín azul` y `blue marlin`.
- Usar esa misma regla en el leaderboard general, las pollas y la vista previa de jueceo para evitar diferencias entre pantallas.
- Mantener la separación estricta:
  - **Leaderboard general:** únicamente pesajes de Marlín Azul, un renglón por ejemplar, ordenados por kg y hora.
  - **Pollas Mini, Media y Mamastrosa:** únicamente pesajes de Marlín Azul, por mayor peso.
  - **Especies Varias:** únicamente pesajes válidos de atún, dorado o wahoo, por mayor peso.
  - **Polla C&R:** únicamente liberaciones, sumadas por puntos.
- Los pesajes seguirán guardando 0 puntos; ese cero dejará de mostrarse como si fuera un error.

### 2. Corregir jueceo y su vista previa

- En Marlín, cambiar la vista previa para que replique exactamente el leaderboard público: ejemplares pesados por kg, no equipos acumulados por puntos.
- Mostrar peso y estado de publicación en los pesajes; no mostrar una columna de puntos para ellos.
- Separar las liberaciones en una vista de C&R con sus puntos, sin sumarlas al ranking general.
- Mostrar los pesajes de especies varias como tales, sin mezclarlos con Marlín Azul.
- Cambiar el registro manual de especie de texto libre a opciones controladas para evitar nuevos nombres incompatibles, conservando sin cambios Sábalo y Junior.
- Mantener claramente el paso **pendiente → autorizar → publicado**, y refrescar las tres clasificaciones después de autorizar.

### 3. Corregir los datos de prueba

- Normalizar las capturas de prueba identificadas como `marlin` a **Marlín Azul** cuando correspondan a pesajes de ese ejemplar.
- Inscribir en las cinco pollas activas a:
  - Los Marlins
  - Delfines Azules
  - Barracudas
- Como Barracudas está en revisión, marcar únicamente su inscripción del torneo de prueba como pagada para que pueda participar en esta simulación.
- Crear participaciones de prueba activas sin generar cobros reales, ingresos financieros ni operaciones de tarjeta.
- No modificar equipos, pagos, capturas ni pollas del torneo real.

### 4. Prueba interna de punta a punta

Preparar datos controlados para los tres equipos y comprobar estos movimientos:

1. Dos marlines pesados del mismo equipo: ambos aparecen como renglones independientes y pueden ocupar 1.º y 2.º.
2. Otro marlín pesado de distinto equipo: el orden cambia por kg; en empate gana el pesaje anterior.
3. Un pesaje de especie varias: aparece solo en esa polla y nunca en el leaderboard general.
4. Liberaciones de Marlín Azul y Pez Vela, con y sin TAG: aparecen solo en C&R con 300/100 puntos y bono de 10.
5. Captura pendiente: aparece en la vista previa, pero no en las clasificaciones públicas.
6. Al autorizarla: se actualizan el leaderboard general y la polla correspondiente sin mezclar puntos con kilos.
7. Validar decimales de kg, conteos de inscritos, bolsas y orden de cada polla.

## Validación final

- Ejecutar comprobaciones automáticas de la lógica de clasificación.
- Recorrer el flujo real en la app con el torneo de prueba: captura manual, revisión, autorización, leaderboard general y las cinco pollas.
- Comparar los resultados visibles con los datos guardados y documentar el resultado de cada escenario.
- Confirmar que Sábalo, Junior y el torneo real permanecen sin cambios.
