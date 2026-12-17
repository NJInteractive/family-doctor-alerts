import Link from 'next/link';

export const dynamic = 'force-dynamic';

/**
 * Terms of service. Drafted Dec 14, 2026 for Ontario health-law review
 * before launch; wording may change on legal advice. Clinic terms are
 * accepted by tick-box on the claim form before checkout.
 */
export default function TermsPage() {
  return (
    <section className="section">
      <div className="container">
        <h1>Terms of service</h1>
        <p className="fine-print">Last updated December 14, 2026.</p>

        <div className="prose">
          <h2>For patients</h2>
          <p>
            Family Doctor Alerts is a directory. We show clinic information
            and status so you can find clinics that may be accepting new
            patients, set an email alert, and send a request to join a
            Verified clinic.
          </p>
          <ul>
            <li>
              We do not provide medical care, book appointments, or roster
              patients. Enrolment is always the clinic&apos;s own decision,
              and sending a request or setting an alert does not guarantee
              you a doctor.
            </li>
            <li>
              Clinic status is set by Verified clinics themselves, or shown
              as not confirmed for free listings compiled from public
              sources. Status can change at any time. Always confirm with
              the clinic directly.
            </li>
            <li>
              If this is an emergency, call 911. If you need urgent care,
              contact a clinic, urgent care centre, or Health811 directly.
            </li>
            <li>
              How we handle your information is described in our{' '}
              <Link href="/privacy">privacy policy</Link>. We hold no OHIP
              numbers and no health information.
            </li>
          </ul>

          <h2>For clinics: Verified subscription terms</h2>
          <p>
            These terms apply when a clinic claims its listing and subscribes
            to Verified. By ticking the acceptance box on the claim form and
            completing checkout, the person claiming confirms they work at
            the clinic and are authorized to agree to these terms for it.
          </p>
          <h3>Fee and trial</h3>
          <ul>
            <li>
              Verified is a flat monthly advertising and listing fee per
              location. There is no per-patient, per-referral, or
              volume-based payment, ever.
            </li>
            <li>
              The pilot starts with a 60-day free trial. A card is collected
              at checkout and nothing is charged during the trial. When the
              trial ends, the monthly fee bills automatically to that card
              until cancelled. The monthly rate shown at checkout is locked for
              that clinic location for as long as its subscription continues
              without interruption. We will not raise that clinic's rate. If
              the clinic cancels and later rejoins, the rate then offered to
              new clinics applies. We email the clinic about a week before the trial
              ends to confirm it is happy, before any charge.
            </li>
            <li>
              The clinic can cancel anytime. Cancellation stops future
              billing and takes effect at the end of the paid period. Fees
              already billed are not refunded for partial months, except
              where the law requires otherwise.
            </li>
          </ul>
          <h3>Verification</h3>
          <ul>
            <li>
              Payment alone does not make a clinic Verified. The Verified
              badge, patient requests, alerts, and portal login go live only
              after we verify the clinic is real and the claimant is
              authorized to act for it.
            </li>
            <li>
              If verification fails, the subscription is cancelled, no fee is
              charged, and the claim information is deleted.
            </li>
          </ul>
          <h3>Clinic responsibilities</h3>
          <ul>
            <li>
              The clinic keeps its status (Accepting, Waitlist, or Paused)
              and listing details accurate and current.
            </li>
            <li>
              Patient requests are reviewed by the clinic itself. The clinic
              decides who to invite, waitlist, or decline, based on its own
              scope, capacity, and fit.
            </li>
            <li>
              Patient contact details received through the site are used only
              to respond to that patient&apos;s request. They are not sold,
              shared, or used for unrelated marketing.
            </li>
          </ul>
          <h3>What we do and do not promise</h3>
          <ul>
            <li>
              We provide the listing, status display, alerts, request inbox,
              and monthly numbers reporting described on the site. We do not
              guarantee any number of patients, requests, or enrolments.
            </li>
            <li>
              Results are ordered by status first, then distance. No clinic
              can pay to rank above another clinic in the same status.
            </li>
            <li>
              We may suspend or remove a listing that is inaccurate,
              misleading, or in breach of these terms, and we may correct or
              remove free listings on request.
            </li>
          </ul>
          <h3>Data</h3>
          <ul>
            <li>
              We hold patient request records so the clinic can review
              requests and see how many patients reached it through the site.
              We hold no OHIP numbers and no health information.
            </li>
            <li>
              When a subscription ends, the clinic&apos;s Verified badge,
              alerts, and request inbox are switched off, and patient
              request records for that clinic are deleted within a
              reasonable period, except records we must keep by law.
            </li>
          </ul>
          <h3>Liability</h3>
          <p>
            The service is provided as described on the site. To the extent
            the law allows, our liability arising from the service is limited
            to the fees paid by the clinic in the three months before the
            claim. Nothing in these terms limits liability that cannot be
            limited by law.
          </p>
          <h3>Changes</h3>
          <p>
            We may update these terms. Material changes for subscribed
            clinics take effect at the next billing period after notice by
            email. Continuing the subscription after that date accepts the
            updated terms.
          </p>
        </div>
      </div>
    </section>
  );
}
