# Corregir el pago de pollas del equipo Alecrín

## Qué está pasando

Alecrín tiene su inscripción pagada y todavía no tiene ninguna polla. Al intentar pagar, la pantalla dice "Pollas seleccionadas: 2" pero el total es de $10,000 (el precio de una sola polla), y al continuar aparece el error "Pollas no encontradas o inválidas".

La causa: la misma polla se está agregando dos veces a la selección. Esto pasa cuando el usuario marca una polla que además es requisito de otra: la app la suma una vez por el clic y otra vez al agregar automáticamente los requisitos. El total se calcula sin repetidos (por eso marca $10,000), pero al enviar el pago se mandan 2 identificadores repetidos y el sistema de cobro los rechaza porque no coinciden con las pollas reales.

## Qué se va a corregir

1. **No permitir pollas repetidas en la selección.** Cada polla se cuenta una sola vez, tanto al marcarla manualmente como cuando se agrega sola por ser requisito de otra. Así el contador y el total siempre coinciden.
2. **Hacer tolerante el cobro.** Si de todos modos llegaran identificadores repetidos, el cobro los une y sigue adelante en lugar de fallar.
3. **Mensaje de error más claro.** Si alguna polla realmente no existe o está desactivada, el aviso dirá cuál, en vez del genérico "Pollas no encontradas o inválidas".
4. **Verificación.** Se prueba el flujo completo de Alecrín (seleccionar Mini + Mamastrosa, que arrastra Media) y se confirma que el total y el número de pollas coinciden y que el pago con tarjeta abre correctamente. No se toca ningún cobro ya realizado.

## Detalles técnicos

- `src/components/equipo/MejorarPollasModal.tsx`: en el efecto de preselección y en `togglePolla`, construir la nueva selección con `Array.from(new Set([...]))` para evitar duplicados; el envío a la función de cobro usa esa lista deduplicada.
- `supabase/functions/upgrade-pollas-checkout/index.ts`: deduplicar `pollaIds` al entrar; comparar contra las pollas encontradas por conjunto de IDs y devolver en el error los IDs que no se encontraron; conservar las demás validaciones (propiedad del equipo, inscripción pagada, duplicados ya comprados, torneo de prueba).
