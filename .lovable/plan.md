# Plan: revertir la inscripción a polla de Eruvey Ortiz

## Contexto encontrado en BD

- Equipo: **Sábalo - Eruvey Ortiz**
- Inscripción al torneo: `b96d5e3d-...` — estado **PAGADO** (no se toca).
- Inscripción a la polla "Polla del torneo Sábalo": `eead171b-f57c-43c7-871d-1bca04ef2c57`, aporte $4,000, estado `activa`.
- Ingreso registrado por esa polla: `37dd979c-...`, $4,000, tipo `polla`, sin `stripe_payment_intent_id` (no vino de Stripe; parece registro manual/seed).

## Acciones

1. **Borrar** la fila `inscripcion_pollas` con id `eead171b-f57c-43c7-871d-1bca04ef2c57` → el equipo deja de estar inscrito a la polla.
2. **Borrar** el ingreso `37dd979c-ca52-4959-b952-8190d7efdd6b` (tipo `polla`, $4,000, sin pago real en Stripe) para que finanzas quede consistente.

## Lo que NO se cambia

- La inscripción al torneo (`b96d5e3d-...`) sigue **PAGADO**.
- Participantes, equipo, pagos del torneo base e ingreso de la inscripción ($9,000) intactos.
- Esquema, RLS y funciones intactos.

Tras esto, Eruvey verá en `/pollas` el botón "Inscribirme a esta polla" y podrá repetir el flujo end-to-end.

## ¿Confirmas?

Si prefieres conservar el ingreso de $4,000 (porque sí entró el dinero) en lugar de borrarlo, dímelo y lo dejo, sólo borro la inscripción a la polla.
