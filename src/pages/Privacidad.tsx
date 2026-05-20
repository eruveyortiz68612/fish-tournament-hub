import LegalLayout from "@/components/LegalLayout";

const Privacidad = () => {
  return (
    <LegalLayout
      title="Política de Privacidad"
      lastUpdated="20 de mayo de 2026"
      lang="es"
      currentPath="privacy"
    >
      <p>
        En <strong>Masters del Golfo</strong> (en adelante, "nosotros" o "la Plataforma") respetamos
        tu privacidad y nos comprometemos a proteger tus datos personales conforme a la Ley Federal
        de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) de México.
      </p>

      <h2>1. Datos que recolectamos</h2>
      <p>Cuando usas nuestra Plataforma para participar en torneos de pesca, podemos recolectar:</p>
      <ul>
        <li><strong>Datos de identificación:</strong> nombre completo, correo electrónico, número de teléfono / WhatsApp.</li>
        <li><strong>Datos del equipo:</strong> nombre del equipo, logo, datos de los integrantes y, en modalidad Junior, datos del responsable adulto y los menores participantes.</li>
        <li><strong>Datos de captura:</strong> fotografías y videos de las piezas capturadas, fecha, hora y coordenadas geográficas asociadas cuando el dispositivo las proporciona.</li>
        <li><strong>Datos de pago:</strong> los pagos con tarjeta son procesados directamente por Stripe. No almacenamos números de tarjeta en nuestros servidores. Para transferencias SPEI almacenamos comprobantes y referencias.</li>
        <li><strong>Datos técnicos:</strong> dirección IP, tipo de dispositivo y registros de uso de la aplicación.</li>
      </ul>

      <h2>2. Cómo usamos tus datos</h2>
      <ul>
        <li>Gestionar tu inscripción y la de tu equipo en los torneos.</li>
        <li>Procesar pagos, reembolsos y emitir comprobantes (recibos PDF).</li>
        <li>Mostrar capturas en el leaderboard público del torneo.</li>
        <li>Enviar notificaciones operativas por correo y WhatsApp (confirmaciones, pagos, resultados).</li>
        <li>Comunicaciones de marketing relacionadas con futuros torneos (puedes darte de baja en cualquier momento).</li>
        <li>Cumplir con obligaciones fiscales y legales.</li>
      </ul>

      <h2>3. Terceros con los que compartimos datos</h2>
      <p>Solo compartimos datos con proveedores estrictamente necesarios para operar la Plataforma:</p>
      <ul>
        <li><strong>Stripe</strong> — procesamiento de pagos con tarjeta.</li>
        <li><strong>STP (Sistema de Transferencias y Pagos)</strong> — recepción de transferencias SPEI.</li>
        <li><strong>Twilio</strong> — envío de mensajes WhatsApp.</li>
        <li><strong>Resend</strong> — envío de correos transaccionales.</li>
        <li><strong>Supabase</strong> — alojamiento seguro de base de datos y archivos.</li>
      </ul>
      <p>No vendemos tus datos personales a terceros.</p>

      <h2>4. Fotos y contenido subido</h2>
      <p>
        Al subir fotos o videos de capturas, otorgas a Masters del Golfo una licencia no exclusiva
        para mostrarlos en el leaderboard del torneo, en redes sociales oficiales del evento y en
        materiales de marketing relacionados. Conservas en todo momento la propiedad de tus
        imágenes y puedes solicitar su retiro contactándonos.
      </p>

      <h2>5. Retención de datos</h2>
      <p>
        Conservamos tus datos mientras tu cuenta esté activa. Los datos relacionados con pagos
        y comprobantes fiscales se conservan por <strong>5 años</strong> conforme a la legislación
        fiscal mexicana, incluso después de que cierres tu cuenta.
      </p>

      <h2>6. Seguridad</h2>
      <p>
        Tus datos se almacenan en servidores con cifrado en reposo y en tránsito (HTTPS/TLS).
        Aplicamos controles de acceso por rol (Row-Level Security) para que solo el personal
        autorizado pueda ver información sensible.
      </p>

      <h2>7. Derechos ARCO</h2>
      <p>
        Tienes derecho a <strong>Acceder, Rectificar, Cancelar u Oponerte</strong> al tratamiento
        de tus datos personales, así como a revocar el consentimiento. Para ejercer estos derechos,
        envíanos un correo a <a href="mailto:contacto@mastersdelgolfo.mx">contacto@mastersdelgolfo.mx</a>.
      </p>

      <h2>8. Edad mínima</h2>
      <p>
        La cuenta de la Plataforma está dirigida a personas mayores de 18 años. Los menores de edad
        pueden participar exclusivamente bajo la modalidad Junior, a través de un responsable
        adulto que acepte estos términos en su nombre.
      </p>

      <h2>9. Cookies y tecnologías similares</h2>
      <p>
        Usamos almacenamiento local del navegador (IndexedDB, localStorage) para permitir el
        funcionamiento offline de la app y mantener tu sesión iniciada. No utilizamos cookies de
        rastreo publicitario de terceros.
      </p>

      <h2>10. Cambios a esta política</h2>
      <p>
        Podemos actualizar esta Política de Privacidad. Publicaremos la versión vigente con su
        fecha de actualización en esta misma página y, cuando los cambios sean materiales, te
        notificaremos por correo.
      </p>

      <h2>11. Contacto</h2>
      <p>
        Responsable: Masters del Golfo<br />
        Correo: <a href="mailto:contacto@mastersdelgolfo.mx">contacto@mastersdelgolfo.mx</a><br />
        Sitio web: <a href="https://torneosmastersdelgolfo.lovable.app">torneosmastersdelgolfo.lovable.app</a>
      </p>
    </LegalLayout>
  );
};

export default Privacidad;
