import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'For clinics | Family Doctor Alerts',
  description:
    'List your clinic as a Verified Accepting Clinic: one flat monthly fee, full control of your Accepting / Waitlist / Paused status, 2 months free to start.',
};

export default async function ForClinicsPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { checkout } = await searchParams;

  return (
    <section className="section">
      <div className="container">
        {checkout === 'success' && (
          <p className="checkout-banner checkout-success" role="status">
            <strong>Checkout complete.</strong> Your 2-month free Verified
            pilot is starting, and nothing was charged today. We will finish
            setting up your listing and login with you directly.
          </p>
        )}
        {checkout === 'cancelled' && (
          <p className="checkout-banner checkout-cancelled" role="status">
            <strong>Checkout cancelled.</strong> Nothing was charged and no
            subscription was started. You can restart whenever you are ready.
          </p>
        )}
        <div className="prose">
          <h1>For clinics</h1>
          <p>
            Patients are looking for you. Family Doctor Alerts puts your
            clinic in front of people nearby who need a family doctor, and
            you stay in control of who you take on.
          </p>
          <h2>You decide who to roster</h2>
          <p>
            We send requests to your clinic; your team reviews each one
            against your own scope and capacity and invites, waitlists, or
            declines. We never auto-accept anyone onto your list, and you can
            pause intake any time. Your listing updates the moment you change
            your status.
          </p>
        </div>

        <h2>One subscription: Verified</h2>
        <div className="plans">
          <div className="plan">
            <h3>Listed: Free</h3>
            <p className="price">
              $0<small> /month</small>
            </p>
            <ul>
              <li>Your clinic appears in search results</li>
              <li>Status shown as not confirmed until you claim it</li>
              <li>No badge, no alert placement</li>
            </ul>
          </div>
          <div className="plan featured">
            <h3>Verified</h3>
            <p className="price">
              $159<small> /month</small>
            </p>
            <p>
              Your rate is locked when you join and never goes up while you
              stay subscribed. Early clinics join at $159/month; later, new
              clinics join at $199/month. Per location. Flat monthly fee,
              never per patient.
            </p>
            <ul>
              <li>
                <strong>Verified Accepting Clinic</strong> badge on your
                listing
              </li>
              <li>Listed accepting-first, included in patient alerts</li>
              <li>Your own status control: Accepting / Waitlist / Paused</li>
              <li>
                <strong>2 months free</strong> Verified pilot to start
              </li>
            </ul>
          </div>
        </div>

        <div className="prose" style={{ marginTop: 28 }}>
          <h2>How the pilot works</h2>
          <p>
            Start with 2 months free Verified. Keep your status current
            (weekly is enough) and patients will find you. After the pilot,
            billing starts at the early-adopter rate of $159/month, per
            location. Cancel anytime. There is no per-patient fee, ever.
          </p>
          <p>
            <Link className="btn btn-teal" href="/claim">
              Claim your clinic
            </Link>
          </p>
          <p className="fine-print">
            Checkout takes a minute and nothing is charged today. We verify
            every claim before the Verified badge and clinic login go live,
            usually within one business day. Already verified?{' '}
            <Link href="/portal">Clinic Login</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
