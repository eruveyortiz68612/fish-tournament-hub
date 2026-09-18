# Dar de baja el equipo "La Jose"

Ya se confirmó que no está en el control manual y no es duplicado de nadie. Se cancela para que Finanzas cuadre exactamente con tu archivo ($870,000 de inscripciones).

## Qué se hace

- La inscripción de La Jose ($17,500, 28 de agosto) queda **cancelada**, con el motivo: "No aparece en el control manual del torneo (18-sep-2026)".
- El equipo queda **inactivo**, así deja de aparecer en listados, leaderboard y equipos inscritos.
- Se retira su cobro de $17,500 de Finanzas.
- No tiene pollas, así que no hay nada más que ajustar.

## Después del cambio

Inscripciones en Finanzas: **$870,000** — idéntico a tu archivo. Pollas siguen en $2,910,000. Total $3,780,000.

## Notas

- No se borra el historial: la inscripción queda marcada como rechazada con su motivo, igual que hicimos con Chokni, Moro y Pepe's team.
- La cuenta del capitán (josescotaita@hotmail.com) no se elimina; solo deja de tener un equipo activo.
- Si en realidad sí pagó, avísame y lo revertimos.

## Detalle técnico

- `inscripciones.fe94dbdc-5f61-44ab-a664-31685398b4e1` → `estado_pago='RECHAZADO'` + `motivo_rechazo`.
- `equipos.f7b9c461-6364-4095-9b81-a67d0099f4be` → `estado='INACTIVO'`.
- Se elimina el ingreso `99879a4c-c895-44b2-b163-992400d4df96` ($1,750,000 centavos).
- Sin cambios en Stripe ni en el código de la app.
