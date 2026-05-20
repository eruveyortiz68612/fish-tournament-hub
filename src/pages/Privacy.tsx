import LegalLayout from "@/components/LegalLayout";

const Privacy = () => {
  return (
    <LegalLayout
      title="Privacy Policy"
      lastUpdated="May 20, 2026"
      lang="en"
      currentPath="privacy"
    >
      <p>
        At <strong>Masters del Golfo</strong> ("we", "us", or "the Platform") we respect your
        privacy and are committed to protecting your personal data in accordance with the Mexican
        Federal Law on Protection of Personal Data Held by Private Parties (LFPDPPP).
      </p>

      <h2>1. Data we collect</h2>
      <p>When you use our Platform to participate in fishing tournaments, we may collect:</p>
      <ul>
        <li><strong>Identification data:</strong> full name, email address, phone / WhatsApp number.</li>
        <li><strong>Team data:</strong> team name, logo, member details, and for Junior modality, data of the responsible adult and minors participating.</li>
        <li><strong>Catch data:</strong> photos and videos of catches, date, time, and associated geographic coordinates when provided by the device.</li>
        <li><strong>Payment data:</strong> card payments are processed directly by Stripe. We do not store card numbers on our servers. For SPEI transfers we store proof and reference numbers.</li>
        <li><strong>Technical data:</strong> IP address, device type, and app usage logs.</li>
      </ul>

      <h2>2. How we use your data</h2>
      <ul>
        <li>Manage your registration and your team's registration in tournaments.</li>
        <li>Process payments, refunds, and issue PDF receipts.</li>
        <li>Display catches on the public tournament leaderboard.</li>
        <li>Send operational notifications via email and WhatsApp (confirmations, payments, results).</li>
        <li>Marketing communications related to future tournaments (you can opt out at any time).</li>
        <li>Comply with tax and legal obligations.</li>
      </ul>

      <h2>3. Third parties we share data with</h2>
      <p>We only share data with providers strictly necessary to operate the Platform:</p>
      <ul>
        <li><strong>Stripe</strong> — card payment processing.</li>
        <li><strong>STP (Sistema de Transferencias y Pagos)</strong> — receiving SPEI transfers.</li>
        <li><strong>Twilio</strong> — sending WhatsApp messages.</li>
        <li><strong>Resend</strong> — sending transactional emails.</li>
        <li><strong>Supabase</strong> — secure hosting of database and files.</li>
      </ul>
      <p>We do not sell your personal data to third parties.</p>

      <h2>4. Photos and uploaded content</h2>
      <p>
        By uploading photos or videos of catches, you grant Masters del Golfo a non-exclusive
        license to display them on the tournament leaderboard, official event social media, and
        related marketing materials. You retain ownership of your images at all times and may
        request their removal by contacting us.
      </p>

      <h2>5. Data retention</h2>
      <p>
        We retain your data while your account is active. Data related to payments and tax
        receipts is retained for <strong>5 years</strong> in accordance with Mexican tax law,
        even after you close your account.
      </p>

      <h2>6. Security</h2>
      <p>
        Your data is stored on servers with encryption at rest and in transit (HTTPS/TLS). We
        apply role-based access controls (Row-Level Security) so only authorized personnel can
        view sensitive information.
      </p>

      <h2>7. ARCO Rights</h2>
      <p>
        You have the right to <strong>Access, Rectify, Cancel or Object</strong> to the processing
        of your personal data, and to revoke consent. To exercise these rights, email us at{" "}
        <a href="mailto:contacto@mastersdelgolfo.mx">contacto@mastersdelgolfo.mx</a>.
      </p>

      <h2>8. Minimum age</h2>
      <p>
        Platform accounts are intended for users 18 years or older. Minors may participate
        exclusively under the Junior modality, through a responsible adult who accepts these
        terms on their behalf.
      </p>

      <h2>9. Cookies and similar technologies</h2>
      <p>
        We use browser local storage (IndexedDB, localStorage) to enable offline functionality
        and keep your session signed in. We do not use third-party advertising tracking cookies.
      </p>

      <h2>10. Changes to this policy</h2>
      <p>
        We may update this Privacy Policy. The current version with its update date will be
        published on this page, and when changes are material we will notify you by email.
      </p>

      <h2>11. Contact</h2>
      <p>
        Data controller: Masters del Golfo<br />
        Email: <a href="mailto:contacto@mastersdelgolfo.mx">contacto@mastersdelgolfo.mx</a><br />
        Website: <a href="https://torneosmastersdelgolfo.lovable.app">torneosmastersdelgolfo.lovable.app</a>
      </p>
    </LegalLayout>
  );
};

export default Privacy;
