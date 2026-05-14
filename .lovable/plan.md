## Objetivo

Para torneos con `modalidad = 'SABALO'`, la inscripción debe ser **individual** (un pescador, no equipo). Se elimina el paso "Participantes" y se reemplaza por la captura individual del pescador, manteniendo todos los demás datos que hoy existen (permiso de pesca, pollas opcionales, resumen y pago).

## Flujo nuevo (SABALO)

```
Pescador  →  Pollas (opcional)  →  Resumen  →  Pago
```

vs Marlín (sin cambios): Equipo → Participantes → Pollas → Resumen → Pago
vs Junior (sin cambios): Participantes (responsable + hijos) → Resumen → Pago

## Cambios

### 1. Nuevo componente `ParticipanteSabaloForm`
`src/components/inscripcion/ParticipanteSabaloForm.tsx` — un solo formulario con:
- **Datos del pescador**: nombre, email, teléfono
- **Permiso de pesca**: número, vigencia, foto (igual que Marlín)
- Aceptación de reglamento
- Sin selector de modalidad de pesca (muro/lancha): no aplica

### 2. `src/pages/Inscripcion.tsx`
- Agregar helper `isSabaloTorneo()` y estado `sabaloData` con la forma `{ pescador, permiso }`.
- Steps progress bar: para SABALO mostrar `[Pescador, Pollas, Resumen, Pago]`.
- En `currentStep === "equipo"`: si SABALO, renderizar `ParticipanteSabaloForm` (en vez de `EquipoForm`); al enviar, ir a `"pollas"`.
- Submit (`handleMetodoPagoSubmit`):
  - Crear `equipo` con `nombre = "Sábalo - {pescador.nombre}"`, `capitan/email/contacto` = pescador. Permiso del pescador.
  - Crear **un solo** `participante` con `user_id = auth.uid()`, `es_responsable = true`, `rol_en_equipo = "Pescador"`.
  - Pollas: igual que Marlín, filtradas ya por modalidad SABALO (lógica existente).
  - Total: `costo_inscripcion + pollas` (1 persona).
- Resumen: vista compacta tipo Junior pero con sección "Pescador" + "Pollas".
- Badge superior: ya existe ('🐟 Torneo Sábalo').

### 3. `Equipos.tsx` y vistas que listan equipos
No requieren cambios estructurales: el equipo Sábalo se guarda con un único participante. Si quieres después renombrar el label "Equipo" → "Pescador" en vistas de Sábalo, lo hacemos en una segunda iteración.

### 4. Sin cambios de DB
Reusamos las tablas `equipos` / `participantes` / `inscripciones` / `inscripcion_pollas` tal cual. No se requiere migración.

## Archivos a tocar

- **Nuevo**: `src/components/inscripcion/ParticipanteSabaloForm.tsx`
- **Editar**: `src/pages/Inscripcion.tsx` (steps, render condicional, submit branch SABALO, resumen)

## Notas técnicas

- El RLS de `inscripciones` exige al menos un `participante` con `user_id = auth.uid()` en el equipo: lo cumplimos creando el pescador como responsable.
- El precio escalonado (`precios_inscripcion`) y Stripe dinámico ya funcionan por `torneo_id`, aplican igual.
- Pollas SABALO: la query existente ya filtra `eq("modalidad", modalidad)`; basta con que existan pollas con `modalidad = 'SABALO'`. Si no hay, el paso muestra lista vacía y se puede saltar.
