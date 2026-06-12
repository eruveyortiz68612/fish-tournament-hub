## Objetivo
Generar un **manual de una sola página en PDF** (tamaño carta), claro y visual, que explique cómo usar el módulo de **Avisos** tanto desde el lado **Admin** como desde el lado **Usuario**.

No se tocará código de la app. Es solo un artefacto descargable que se entrega en el chat.

## Contenido del manual (1 página)

**Encabezado**
- Título: "Manual rápido — Módulo de Avisos"
- Subtítulo: Torneos Masters del Golfo
- Colores de marca: Midnight Blue `#183250` + Soft Cream `#F1CE81`.

**Sección 1 — Para usuarios (¿cómo veo los avisos?)**
1. Abre el menú y entra a **Avisos** (icono de megáfono 📣 arriba a la derecha; un número rojo indica avisos sin leer).
2. Activa el switch **"Notificaciones push"** para recibirlos aunque no tengas la app abierta.
3. Toca un aviso para verlo completo y reacciona con 👍 ❤️ 🎣 si quieres.

**Sección 2 — Para administradores (¿cómo creo y envío un aviso?)**
1. Entra a **Admin → Avisos**.
2. Pulsa **"Nuevo aviso"** y llena: título, mensaje, imagen (opcional), audiencia (todos / capitanes / staff), fecha de publicación y de expiración.
3. Guarda como **Borrador** o **Publica** directo.
4. Para enviar push inmediato: en la tarjeta del aviso pulsa **"Push"**.
   - Verás: `OK: N · Fallos: N`. Si todo falla, pide a los usuarios reactivar notificaciones desde `/avisos`.

**Sección 3 — Tips rápidos (caja amarilla destacada)**
- Las notificaciones push **solo funcionan con la app instalada** en Android/iOS o agregada a pantalla de inicio.
- Si un usuario no recibe el push: que apague y vuelva a encender el switch de Notificaciones en `/avisos`.
- Los avisos expirados se ocultan automáticamente.

**Pie de página**
- Fecha de generación · v1 · Soporte: dentro de la app → Ayuda.

## Cómo se va a generar

- Script Node con `docx` → exportar a PDF con LibreOffice, **o** directamente HTML→PDF con `puppeteer`/`weasyprint`. Iremos por la ruta más simple: **HTML + Chromium headless** para tener control total del diseño en una sola hoja.
- Paleta y tipografía acordes a la marca (sans-serif moderna, sin serifas).
- Salida: `/mnt/documents/manual-avisos.pdf`, entregado con `<presentation-artifact>`.

## Lo que NO se hace
- No se modifica ningún archivo del proyecto.
- No se cambia el módulo de Avisos.
- No se altera código de push, edge functions ni UI.

## Validación
- Convertir el PDF a imagen y revisar que todo entre en **una sola página**, sin texto cortado y con colores legibles. Si no cabe, ajustar tamaños y re-generar `manual-avisos_v2.pdf`.
