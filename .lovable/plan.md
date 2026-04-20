

## Plan: Confirmar a Alvaro Gamboa + desactivar confirmación de email

### Parte 1 — Confirmar manualmente a `alvarogam@gmail.com`

Ejecutar UPDATE puntual sobre `auth.users`:

```sql
UPDATE auth.users 
SET email_confirmed_at = now(), 
    confirmed_at = now()
WHERE email = 'alvarogam@gmail.com' 
  AND email_confirmed_at IS NULL;
```

- Filtro doble (email + `IS NULL`) garantiza que solo afecta a este usuario.
- No toca contraseña, metadata ni roles.
- Tras esto, Alvaro entra normal con su email + contraseña actuales.

### Parte 2 — Desactivar confirmación de email para nuevos registros

Activar **auto-confirm signups** en la configuración de auth de Lovable Cloud.

Efecto:
- Nuevos usuarios quedan confirmados al instante; pueden iniciar sesión sin abrir correo.
- Ya no se envía el correo de "Confirma tu cuenta".
- Recuperación de contraseña sigue funcionando igual.
- Correos transaccionales (confirmación de inscripción, recibos PDF, WhatsApp) sin cambios.

### Parte 3 — Ajuste UX en `src/pages/Auth.tsx`

En `handleSignUp`, tras `supabase.auth.signUp` exitoso:
- Si `data.session` viene poblado (caso esperado con auto-confirm), redirigir a `/` automáticamente con toast "¡Bienvenido!".
- Fallback: si no hay sesión, mostrar toast actual y dejar al usuario en pestaña "Iniciar sesión".

Cambio mínimo y retrocompatible: si auto-confirm fallara o se reactivara en el futuro, el flujo viejo sigue funcionando.

### Parte 4 — Guardar plan Junior multi-hijos en memoria

Crear `mem://feature/junior-multi-hijos` con el plan completo aprobado:
- 1-6 hijos por responsable, modalidad única (muro o lancha) compartida por todos
- Cobro proporcional: `costo_inscripcion × N hijos` + pollas (1 vez)
- Migración aditiva: `capturas.participante_id` y `participantes.es_responsable` (ambos nullable)
- Selector "¿Quién pescó?" en captura cuando hay >1 hijo
- Leaderboard JUNIOR agrupado por `participante_id` con fallback a `equipo_id`
- Pregunta pendiente al retomar: confirmar Opción A (cobro por hijo) vs Opción B (precio fijo familia)

Agregar entrada en `mem://index.md` bajo Memorias para retomarlo cuando lo indiques.

### Riesgos y mitigación

| Riesgo | Severidad | Mitigación |
|--------|-----------|------------|
| Spam / cuentas falsas sin verificación | Media | Aceptable (torneo cerrado, inscripción requiere pago real); reversible |
| Typos de email | Media | Correos transaccionales siguen llegando; rebotes quedan registrados |
| Otros usuarios sin confirmar pendientes | Baja | UPDATE solo aplica a Alvaro; otros casos se atienden individual |
| Romper login de usuarios actuales | Nula | Solo afecta flujo de signup nuevo |

### Lo que NO se toca

- Contraseñas de ningún usuario.
- Recuperación de contraseña.
- Edge functions, RLS, Stripe, SPEI, capturas, leaderboard.
- Plan Junior multi-hijos (queda guardado).

### Despliegue

1. UPDATE para confirmar a Alvaro.
2. Activar auto-confirm en config de auth.
3. Ajuste menor en `Auth.tsx` para auto-redirigir tras signup.
4. Guardar plan Junior en `mem://feature/junior-multi-hijos` y actualizar `mem://index.md`.
5. Avisar a Alvaro por WhatsApp que ya puede entrar.

