## Plan

Ocultar la opción **Registrar Captura** del menú de participantes cuando el torneo activo es de modalidad **SÁBALO**. No se modifica programación de capturas ni la ruta; solo se esconde el enlace en el menú (desktop y móvil).

### Cambio
En `src/components/Layout.tsx`, en los dos lugares donde aparece el link `/registrar-captura` (nav desktop y mobile sheet):

- Condición actual: `user && !isStaff`
- Nueva condición: `user && !isStaff && torneoModalidad !== 'SABALO'`

Resultado:
- Torneo SÁBALO: el participante no ve "Registrar Captura" (las capturas se hacen manuales por staff).
- Otras modalidades (MARLIN, JUNIOR, etc.): se mantiene visible igual que hoy.
- Staff sigue sin verlo (ya no lo veían).
- La ruta y la página `RegistrarCaptura` quedan intactas por si se vuelve a habilitar.