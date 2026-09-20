# Que el juez pueda validar y capturar sin que se atore

## Qué encontré

Al revisar el proceso de validación hay tres puntos donde la pantalla se puede quedar
girando sin terminar nunca, y coinciden con lo que reporta el juez ("se atora"):

1. **El aviso al equipo no tiene límite de tiempo.** Cuando el juez aprueba o rechaza,
   la captura sí se guarda, pero después la app se queda esperando a que salga el
   aviso (campanita y notificación al teléfono del equipo). Si esa llamada no responde
   —señal mala, servidor lento— el botón se queda en espera para siempre, aunque la
   validación ya haya quedado registrada. El juez cree que no pasó nada y vuelve a
   intentar.
2. **Ningún paso tiene tiempo máximo.** Ni la comprobación de sesión, ni el guardado,
   ni la subida del video en la captura manual. Cualquiera de ellos, con señal
   intermitente, deja el botón en "Guardando…" indefinidamente.
3. **En la pantalla del juez la app nunca se actualiza sola.** "Jueceo" está marcada
   como pantalla delicada: solo aparece el aviso fijo de versión nueva, pero si su
   teléfono trae una copia vieja instalada, seguirá con el comportamiento anterior
   hasta que toque el botón. Como el reporte es de un solo juez y los demás sí pueden,
   es muy probable que su app instalada esté en una versión vieja.

## Qué voy a cambiar

1. **Primero se guarda, luego se avisa.** Al validar o rechazar, en cuanto la captura
   queda guardada aparece la confirmación y el diálogo se cierra. El aviso al equipo se
   manda por detrás; si falla, sale un mensaje aparte, pero ya nunca bloquea al juez.
2. **Tiempos máximos claros.** Cada paso (sesión, guardado, subida de video) corta a
   los 20 segundos con un mensaje entendible y botón **Reintentar**, en vez de quedarse
   girando. Si el guardado ya había entrado, al reintentar no se duplica nada.
3. **Aviso de conexión.** Si el teléfono no tiene internet en ese momento, el juez ve
   "Sin conexión: no se puede validar ahora" antes de intentar, en lugar de esperar en
   vano.
4. **Salida para versión vieja en la pantalla del juez.** Si el teléfono trae una copia
   vieja, en "Jueceo" aparece la misma tarjeta "Tienes una versión antigua" con
   **Actualizar ahora** que ya existe en Clasificación, en lugar de solo el aviso
   pequeño.
5. **Comprobación.** Entrar con una cuenta de juez y validar una captura de prueba,
   confirmando que el botón termina siempre (aprobar, rechazar y captura manual).

No se toca la puntuación, los criterios de desempate, ni los datos ya registrados.

## Detalles técnicos

- `src/components/jueceo/CapturaReview.tsx`: mover `notificarEquipo` fuera del `try`
  bloqueante (dispararlo tras cerrar el diálogo, con `void` + toast de error);
  envolver `auth.getUser()` y el `update` de `capturas` con `withTimeout` (20 s) de
  `src/lib/appVersion.ts`; `finally { setLoading(false) }` garantizado en todas las
  rutas; guard `navigator.onLine === false` antes de enviar.
- `src/components/jueceo/CapturaManualDialog.tsx`: mismos `withTimeout` en
  `auth.getUser()`, `storage.upload`, insert de `capturas`/`captura_media`; el insert
  de `audit_log` y los avisos pasan a ser no bloqueantes.
- `src/pages/Jueceo.tsx`: usar `useStaleBuild()` y renderizar `StaleBuildCard` antes
  del contenido, igual que `Leaderboard.tsx`.
- Sin migraciones, sin cambios en RLS ni edge functions.
