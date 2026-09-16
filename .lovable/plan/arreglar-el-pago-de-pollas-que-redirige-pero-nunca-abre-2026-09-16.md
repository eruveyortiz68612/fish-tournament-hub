# Arreglar el pago de pollas que "redirige" pero nunca abre

## Qué está pasando

Revisé los registros del servidor: cada vez que Alecrín intenta pagar, la página de pago **sí se genera correctamente** (se crearon varias en los últimos minutos, con las 5 pollas y la comisión). El problema es del lado del teléfono: la app intenta abrir el pago en **una pestaña nueva**, y el navegador/la app instalada la bloquea. Por eso ven el mensaje "Redirigiendo al pago..." y después nada.

## Qué se va a cambiar

1. **Abrir el pago en la misma pantalla.** En vez de una pestaña nueva, la app lleva directo a la página de pago de Stripe. Al terminar, Stripe regresa al usuario a la app como siempre.
2. **Botón de respaldo visible.** Si por alguna razón la redirección no ocurre, queda en pantalla un botón grande "Abrir página de pago" con el enlace, en lugar de cerrarse la ventana y perder el enlace.
3. **No cerrar la ventana antes de tiempo.** Hoy la ventana se cierra apenas se pide el pago; se mantendrá abierta hasta que la redirección ocurra.
4. Mismo arreglo en el otro lugar donde se abre un pago en pestaña nueva (agregar participante), para que no vuelva a pasar ahí.

## Qué NO cambia

Precios, comisión, pollas seleccionadas, la opción de pagar por transferencia y el registro del pago quedan igual.

## Detalle técnico

- `src/components/equipo/MejorarPollasModal.tsx`: reemplazar `window.open(data.url, "_blank")` por `window.location.assign(data.url)`; guardar la URL en estado y mostrar un enlace de respaldo en el modal; no llamar `onOpenChange(false)` antes de la redirección.
- `src/components/equipo/AgregarParticipanteModal.tsx`: mismo cambio de `window.open` a redirección en la misma pestaña, con enlace de respaldo.
- Sin cambios en las funciones de servidor ni en Stripe.
