## Plan

1. **Confirmar el origen del dato fantasma**
   - La base ya no tiene una inscripción activa de Eruvey Ortiz en `inscripcion_pollas`.
   - La función `get_pollas_inscritos` devuelve 5 inscritos, pero la vista muestra 6; eso apunta a caché offline/PWA sirviendo una respuesta vieja.

2. **Corregir el caché para datos de Pollas**
   - Ajustar la configuración PWA para que las consultas dinámicas de pollas no se guarden ni se sirvan desde caché viejo.
   - Mantener el soporte offline general de la app, pero evitar caché en endpoints críticos como inscritos, bolsas y rankings de pollas.

3. **Forzar refresco limpio en la pantalla `/pollas`**
   - Añadir un refresco explícito de datos al entrar, volver a la pestaña o presionar “Refrescar”.
   - Evitar que la UI conserve una lista anterior si la consulta actual devuelve menos inscritos.

4. **Validar**
   - Revisar que `get_pollas_inscritos` siga devolviendo 5 inscritos.
   - Confirmar que Eruvey Ortiz ya no aparezca en “Pescadores inscritos” y que la bolsa baje a $20,000 total / $18,000 a repartir.