# Arreglar las pollas que no se ven (y revisar la clasificación de Mauricio)

## Qué encontré

**Pollas: está roto para todos, no solo para Mauricio.** La pantalla de Pollas pide al
servidor dos listas (los equipos inscritos en cada polla y los participantes) y el
servidor las está rechazando con "permiso denegado". Lo comprobé directamente contra el
servidor: ambas consultas responden error a cualquier usuario, incluido el staff. Por eso
la pantalla se queda vacía o sin cargar. Es un permiso que quedó sin otorgar cuando se
crearon esas consultas; no es un problema de su cuenta ni de su pago.

**Su cuenta está bien.** Mauricio Barragán (maubarratorr22@hotmail.com) está ligado al
equipo VeRoMar, con inscripción PAGADA en el torneo Marlín activo. Su último inicio de
sesión registrado es del 31 de agosto.

**Clasificación: los datos sí se pueden leer.** Probé la consulta de la clasificación sin
sesión y devuelve a todos los equipos, y hay 53 capturas publicadas visibles. Así que del
lado del servidor no hay bloqueo. Lo más probable es que su teléfono traiga la copia vieja
de la app (el mismo caso que Don Balta y Cachorro) o que esté entrando sin señal; eso lo
confirmo con una prueba entrando con su propia cuenta, sin suponerlo de antemano.

## Qué voy a hacer

1. **Dar el permiso que falta a las dos consultas de Pollas**, para que la pantalla vuelva
   a cargar para todos los participantes. Es solo permiso de lectura de lo que la pantalla
   ya muestra (equipo, capitán, logo y aporte); no expone teléfonos ni correos.
2. **Comprobar Pollas después del cambio** desde una sesión de participante: que aparezcan
   las pollas, sus inscritos y los participantes.
3. **Revisar la clasificación entrando con la cuenta de Mauricio** para ver exactamente qué
   le sale: la tabla completa, la tarjeta de "versión antigua", o una pantalla vacía. Si es
   versión vieja, se resuelve con la actualización ya publicada; si sale algo distinto,
   te reporto el hallazgo antes de tocar más código.
4. **Avisarle qué hacer** según el resultado (cerrar por completo la app instalada y
   abrirla con internet, o nada si ya quedó con el cambio de permisos).

No se tocan puntos, desempates, montos ni pagos.

## Detalles técnicos

- Migración: `GRANT EXECUTE ON FUNCTION public.get_pollas_inscritos(uuid),
  public.get_pollas_participantes(uuid) TO anon, authenticated, service_role;`
  (hoy solo tienen EXECUTE `supabase_read_only_user`, por eso PostgREST devuelve 42501).
  Ambas ya son SECURITY DEFINER y devuelven solo campos públicos.
- Verificación: `curl` de ambos RPC con la clave pública, y prueba en navegador de
  `/pollas` y `/leaderboard` con sesión del usuario 114105b9-9e18-415c-abf1-f7b917dd6e63
  (requiere aprobación para generar la sesión de prueba).
- Sin cambios en RLS de tablas ni en la lógica de ranking.
