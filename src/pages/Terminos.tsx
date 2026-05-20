import LegalLayout from "@/components/LegalLayout";

const Terminos = () => {
  return (
    <LegalLayout
      title="Términos y Condiciones"
      lastUpdated="20 de mayo de 2026"
      lang="es"
      currentPath="terms"
    >
      <p>
        Bienvenido a <strong>Masters del Golfo</strong>. Estos Términos y Condiciones regulan el
        uso de nuestra Plataforma (sitio web y aplicación móvil) para la gestión de inscripciones
        y operación de torneos de pesca. Al crear una cuenta o usar la Plataforma, aceptas estos
        términos en su totalidad.
      </p>

      <h2>1. Descripción del servicio</h2>
      <p>
        Masters del Golfo es una plataforma de gestión integral de torneos de pesca que permite:
        inscripciones en línea, registro de capturas, leaderboard en tiempo real, procesamiento de
        pagos y comunicación con los participantes.
      </p>

      <h2>2. Cuenta de usuario</h2>
      <ul>
        <li>Debes proporcionar información veraz, precisa y completa al registrarte.</li>
        <li>Eres responsable de mantener la confidencialidad de tu contraseña y de toda actividad realizada con tu cuenta.</li>
        <li>Debes tener al menos 18 años para crear una cuenta. Los menores participan a través de la modalidad Junior bajo un responsable adulto.</li>
        <li>Nos reservamos el derecho de suspender cuentas que violen estos términos o las reglas del torneo.</li>
      </ul>

      <h2>3. Inscripciones y pagos</h2>
      <ul>
        <li>Los precios de inscripción se muestran en pesos mexicanos (MXN) e incluyen impuestos cuando aplica.</li>
        <li>Los pagos se procesan a través de Stripe (tarjeta) o transferencia SPEI vía STP.</li>
        <li>Una inscripción se considera <strong>confirmada</strong> únicamente cuando el pago ha sido recibido y verificado.</li>
        <li>Existe un monto mínimo de pago y las comisiones bancarias aplicables se reflejan en el resumen previo al cobro.</li>
      </ul>

      <h2>4. Reembolsos y cancelaciones</h2>
      <p>
        La política de reembolsos se rige por el <strong>reglamento oficial del torneo vigente</strong>,
        disponible en la sección de Reglamento dentro de la Plataforma. En términos generales:
      </p>
      <ul>
        <li>Las cancelaciones realizadas con anticipación pueden recibir reembolso parcial o total según el reglamento.</li>
        <li>Las comisiones bancarias no son reembolsables.</li>
        <li>Los reembolsos se procesan por el mismo medio de pago original.</li>
      </ul>

      <h2>5. Reglas del torneo</h2>
      <p>
        El reglamento específico de cada torneo (modalidades MARLIN, JUNIOR o SÁBALO, vedas, especies
        válidas, horarios, jueceo) es parte integral de estos Términos. Al inscribirte aceptas
        cumplir con dicho reglamento.
      </p>

      <h2>6. Contenido subido por el usuario</h2>
      <ul>
        <li>Las fotografías y videos que subas deben corresponder a capturas reales realizadas durante el torneo y por miembros registrados de tu equipo.</li>
        <li>Otorgas a Masters del Golfo una licencia no exclusiva, mundial y gratuita para usar dicho contenido en el leaderboard, redes sociales oficiales del torneo y materiales de marketing.</li>
        <li>Conservas la propiedad de tus imágenes.</li>
        <li>Está prohibido subir contenido falso, manipulado, ofensivo o que infrinja derechos de terceros. Cualquier captura comprobadamente falsa resultará en descalificación.</li>
      </ul>

      <h2>7. Conducta aceptable</h2>
      <p>No se permite:</p>
      <ul>
        <li>Usar la Plataforma para fines ilícitos o fraudulentos.</li>
        <li>Suplantar identidad de otros usuarios.</li>
        <li>Intentar acceder sin autorización a partes restringidas del sistema.</li>
        <li>Interferir con la operación normal de la Plataforma.</li>
      </ul>

      <h2>8. Limitación de responsabilidad</h2>
      <p>
        Masters del Golfo se proporciona "tal cual". No garantizamos disponibilidad continua sin
        interrupciones. No somos responsables por daños indirectos, incidentales o consecuentes
        derivados del uso de la Plataforma, incluyendo (sin limitarse a) pérdida de datos,
        lucro cesante o interrupciones del servicio.
      </p>
      <p>
        La participación en actividades de pesca implica riesgos inherentes. Los participantes
        son responsables de su propia seguridad y la de sus embarcaciones.
      </p>

      <h2>9. Propiedad intelectual</h2>
      <p>
        El nombre "Masters del Golfo", el logo, el diseño de la Plataforma y todo el software son
        propiedad nuestra y están protegidos por las leyes de propiedad intelectual aplicables.
      </p>

      <h2>10. Modificaciones</h2>
      <p>
        Podemos modificar estos términos en cualquier momento. Las modificaciones entran en vigor
        al publicarse en esta página. El uso continuo de la Plataforma constituye aceptación de
        los términos modificados.
      </p>

      <h2>11. Ley aplicable y jurisdicción</h2>
      <p>
        Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Cualquier
        controversia se resolverá en los tribunales competentes de México.
      </p>

      <h2>12. Contacto</h2>
      <p>
        Para dudas sobre estos términos:<br />
        Correo: <a href="mailto:contacto@mastersdelgolfo.mx">contacto@mastersdelgolfo.mx</a>
      </p>
    </LegalLayout>
  );
};

export default Terminos;
