import Link from 'next/link';

export const dynamic = 'force-dynamic';

/**
 * /claim/complete — where Stripe checkout lands after a clinic claims its
 * listing. Confirmation and next steps only: the clinic has already seen
 * the pricing page and paid, so nothing here sells anything.
 */
export default function ClaimCompletePage() {
  return (
    <section className="section">
      <div className="container">
        <p className="checkout-banner checkout-success" role="status">
          <strong>Checkout complete.</strong> Your 2-month free Verified
          pilot is starting, and nothing was charged today.
        </p>
        <h1>What happens next</h1>
        <div className="prose">
          <p>
            We verify every claim before the Verified badge and clinic login
            go live, usually within one business day. We may call the clinic
            to confirm it is really you.
          </p>
          <p>
            Once verified, we will email your login details. From there you
            set your status (Accepting, Waitlist or Paused) and start
            receiving patient requests.
          </p>
          <p>
            A confirmation email is on its way to the address you gave us.
          </p>
        </div>
        <p style={{ marginTop: 24 }}>
          <Link className="btn btn-teal" href="/">
            Back to Family Doctor Alerts
          </Link>
        </p>
      </div>
    </section>
  );
}
