# Reglamento definitivo Marlín Azul 2026

## Qué se hace

1. **Publicar el PDF definitivo**
   - Reemplazar el archivo actual de descarga (`reglamento-marlin-2026.pdf`) por el documento que subiste, para que el botón "Descargar Reglamento PDF" de la pestaña Marlín entregue la versión definitiva.

2. **Actualizar la pestaña Marlín en /reglamento**
   Alinear el contenido mostrado con el texto definitivo:
   - **Categoría Marlín Azul**: talla mínima 99", se premian los 3 primeros por mayor peso; un mismo equipo puede tomar más de un lugar. Añadir los casos A y B: si no hay capturas, los premios (no trofeos) pasan a los de mayor puntaje de la Polla C&R; si no hay ganadores, se rifan entre los equipos inscritos.
   - **Puntuación C&R**: Marlín Azul 300, Pez Vela 100, TAG +10 (solo un TAG por ejemplar liberado).
   - **Pollas**: Mini / Media / Master / Mamastrosa por mayor peso del Marlín Azul (Mamastrosa requiere estar inscrito en todas las pollas Marlín Azul); Polla C&R por mayor puntaje; Especies Varias (Atún, Dorado, Wahoo) por mayor peso, sin peso mínimo y no acumulable. Reparto 50/30/20 del 90%; repayment del 90% si la polla queda desierta; las pollas son opcionales.
   - **Desempates**: pollas por peso → primer ejemplar presentado en báscula; C&R → 1er Marlín Azul liberado, 1er Pez Vela liberado, 1er Marlín Azul taggeado, 1er Pez Vela taggeado; Especies Varias → primer espécimen presentado en báscula.
   - **Nuevas secciones** (hoy no están en la página): evidencia en video obligatoria y qué debe verse; pesaje y registros (báscula oficial en Centro Comercial y Marina El Dorado, horarios por día, comprobante firmado por el juez, línea máx. 130 lb, sin mutilaciones); protestas (por escrito, depósito equivalente a la inscripción, no válidas tras la premiación); comunicación (radio VHF canal 71); descalificaciones; horario del torneo y programa de días (16, 18, 19 y 20 de septiembre 2026).
   - **Inscripción**: número libre de pescadores y cañas por embarcación, la tripulación puede auxiliar; permiso de pesca vigente obligatorio; derecho de admisión.

3. **Revisión del sistema (backend/lógica)**
   Lo ya implementado sigue siendo correcto: puntos C&R 300/100/+10, pesaje en kilogramos, ranking de las pollas de peso por `peso_kg`, y las pollas Mini/Media/Master/Mamastrosa con su cadena de prerequisitos. El único hueco frente al reglamento definitivo:
   - **Falta la "Polla Marlín C&R"** como polla inscribible (hoy solo existen Mini, Media, Master, Mamastrosa y Especies Varias). Se agrega esa polla para modalidad MARLIN, sin prerequisito, y el ranking de esa polla se calcula por suma de puntos de liberación (la rama por puntos ya existe en el código de pollas).

   Nota: aún no existe un torneo MARLIN 2026 creado en el sistema; las fechas y el precio de inscripción se cargarán cuando lo crees desde el panel de Admin.

## Detalles técnicos

- Sustitución de `public/docs/reglamento-marlin-2026.pdf` por el PDF subido.
- Reescritura de la sección `TabsContent value="marlin"` en `src/pages/Reglamento.tsx` con las tarjetas nuevas (mismo estilo de tokens y componentes ya usados).
- Migración: `INSERT` de la polla "Marlín C&R" en `public.pollas` (modalidad MARLIN, `requiere_id` nulo, monto a definir por Admin). Si quieres un monto y precio de Stripe específicos, dímelo y lo incluyo.
- Sin cambios en jueceo ni en el cálculo de capturas.

## Pregunta abierta

¿Qué monto debe tener la Polla Marlín C&R? Si no lo indicas, se crea con monto 0 y lo ajustas desde el panel de Admin.
