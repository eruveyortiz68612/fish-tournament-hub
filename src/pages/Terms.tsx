import LegalLayout from "@/components/LegalLayout";

const Terms = () => {
  return (
    <LegalLayout
      title="Terms & Conditions"
      lastUpdated="May 20, 2026"
      lang="en"
      currentPath="terms"
    >
      <p>
        Welcome to <strong>Masters del Golfo</strong>. These Terms & Conditions govern the use of
        our Platform (website and mobile app) for managing registrations and operating fishing
        tournaments. By creating an account or using the Platform, you accept these terms in full.
      </p>

      <h2>1. Service description</h2>
      <p>
        Masters del Golfo is an integral tournament management platform that enables: online
        registrations, catch recording, real-time leaderboard, payment processing, and
        communication with participants.
      </p>

      <h2>2. User account</h2>
      <ul>
        <li>You must provide true, accurate, and complete information when registering.</li>
        <li>You are responsible for maintaining the confidentiality of your password and for all activity under your account.</li>
        <li>You must be at least 18 years old to create an account. Minors participate through the Junior modality under a responsible adult.</li>
        <li>We reserve the right to suspend accounts that violate these terms or tournament rules.</li>
      </ul>

      <h2>3. Registrations and payments</h2>
      <ul>
        <li>Registration prices are shown in Mexican pesos (MXN) and include taxes when applicable.</li>
        <li>Payments are processed through Stripe (card) or SPEI transfer via STP.</li>
        <li>A registration is considered <strong>confirmed</strong> only when payment has been received and verified.</li>
        <li>A minimum payment amount applies, and bank fees are reflected in the summary prior to charging.</li>
      </ul>

      <h2>4. Refunds and cancellations</h2>
      <p>
        Refund policy is governed by the <strong>official rules of the active tournament</strong>,
        available in the Rules section within the Platform. In general:
      </p>
      <ul>
        <li>Cancellations made in advance may receive partial or full refund per the rules.</li>
        <li>Bank fees are non-refundable.</li>
        <li>Refunds are processed through the original payment method.</li>
      </ul>

      <h2>5. Tournament rules</h2>
      <p>
        The specific rules of each tournament (MARLIN, JUNIOR or SÁBALO modalities, closed seasons, valid
        species, schedules, judging) are an integral part of these Terms. By registering you agree
        to comply with said rules.
      </p>

      <h2>6. User-uploaded content</h2>
      <ul>
        <li>Photos and videos you upload must correspond to real catches made during the tournament by registered members of your team.</li>
        <li>You grant Masters del Golfo a non-exclusive, worldwide, royalty-free license to use such content on the leaderboard, official tournament social media, and marketing materials.</li>
        <li>You retain ownership of your images.</li>
        <li>Uploading false, manipulated, offensive content, or content infringing third-party rights is prohibited. Any verifiably false catch will result in disqualification.</li>
      </ul>

      <h2>7. Acceptable conduct</h2>
      <p>The following is not permitted:</p>
      <ul>
        <li>Using the Platform for illegal or fraudulent purposes.</li>
        <li>Impersonating other users.</li>
        <li>Attempting unauthorized access to restricted parts of the system.</li>
        <li>Interfering with the normal operation of the Platform.</li>
      </ul>

      <h2>8. Limitation of liability</h2>
      <p>
        Masters del Golfo is provided "as is". We do not guarantee continuous availability without
        interruptions. We are not liable for indirect, incidental, or consequential damages
        arising from use of the Platform, including (without limitation) data loss, lost profits,
        or service interruptions.
      </p>
      <p>
        Participation in fishing activities involves inherent risks. Participants are responsible
        for their own safety and the safety of their vessels.
      </p>

      <h2>9. Intellectual property</h2>
      <p>
        The name "Masters del Golfo", the logo, the Platform design, and all software are our
        property and are protected by applicable intellectual property laws.
      </p>

      <h2>10. Modifications</h2>
      <p>
        We may modify these terms at any time. Modifications take effect upon publication on this
        page. Continued use of the Platform constitutes acceptance of the modified terms.
      </p>

      <h2>11. Governing law and jurisdiction</h2>
      <p>
        These terms are governed by the laws of the United Mexican States. Any dispute will be
        resolved in the competent courts of Mexico.
      </p>

      <h2>12. Contact</h2>
      <p>
        For questions about these terms:<br />
        Email: <a href="mailto:contacto@mastersdelgolfo.mx">contacto@mastersdelgolfo.mx</a>
      </p>
    </LegalLayout>
  );
};

export default Terms;
