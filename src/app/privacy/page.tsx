import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy policy | Family Doctor Alerts',
  description:
    'Family Doctor Alerts holds no OHIP numbers and no health information. Read what we collect, why, and how to unsubscribe.',
};

export default function PrivacyPage() {
  return (
    <section className="section">
      <div className="container prose">
        <h1>Privacy policy</h1>
        <p>Last updated: December 8, 2026.</p>

        <h2>What we collect</h2>
        <ul>
          <li>
            <strong>Patients:</strong> only your email address, the clinic
            (or area) you asked to be alerted about, and the fact that you
            consented to receive alert emails. That is all.
          </li>
          <li>
            <strong>Clinics:</strong> your clinic&apos;s public listing
            details (name, area, languages, status) and your login email.
          </li>
        </ul>

        <h2>What we never collect</h2>
        <p>
          We hold <strong>no OHIP numbers</strong> and <strong>no health
          information</strong>, no symptoms, conditions, medications, or
          medical history. We never ask for them, and there is nowhere on this
          site to enter them. If a clinic invites you, you deal with the
          clinic directly; your medical information stays with the clinic.
        </p>

        <h2>Why we hold your email</h2>
        <p>
          Only to send the alert you asked for: an email when a clinic in
          your area starts accepting new patients, plus a confirmation email
          when you sign up. No newsletters, no marketing, no sale or sharing
          of your email address with anyone. We do not share your email with
          clinics unless you choose to apply to one.
        </p>

        <h2>Consent and unsubscribing (CASL)</h2>
        <p>
          We only email you because you expressly asked us to. You tick a
          consent box when you sign up. Every email we send carries a
          one-tap unsubscribe link that works without a login, and
          unsubscribing stops all further emails immediately. You can also
          ask us to delete your address entirely by emailing us (contact
          details on the site footer once the launch mailbox is set up).
        </p>

        <h2>How long we keep it</h2>
        <p>
          Your signup stays active until you unsubscribe or ask for deletion.
          Unsubscribed addresses are kept only as a suppression record (so we
          never email you again by mistake) and are never used for any other
          purpose.
        </p>

        <h2>Cookies and analytics</h2>
        <p>
          The site remembers only your light/dark display preference on your
          own device. No tracking cookies are used at launch.
        </p>

        <h2>Distance search</h2>
        <p>
          When you search by postal code, only the first three characters
          (your postal code area) are used, and the lookup happens on our own
          server against a bundled dataset. Your postal code is never sent
          to a third party and is not stored. Postal code area locations are
          from GeoNames, used under the Creative Commons Attribution 4.0
          licence.
        </p>

        <h2>Questions</h2>
        <p>
          Contact details for privacy questions will be listed here once the
          launch mailbox is set up. This policy will be reviewed by an Ontario
          health lawyer before the site charges any clinic or launches. It is
          not legal advice.
        </p>
      </div>
    </section>
  );
}
