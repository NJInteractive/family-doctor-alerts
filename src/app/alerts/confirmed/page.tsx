import Link from 'next/link';

/** Landing page for the confirmation link in the alert signup email.
 *  Reached after a successful signup (the API also shows the same state
 *  in-page). If the mailer was not configured, no email was sent and this
 *  page explains that plainly. */
export default async function AlertConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ emailSent?: string; clinic?: string }>;
}) {
  const params = await searchParams;
  const emailSent = params.emailSent === '1';
  return (
    <section className="section">
      <div className="container prose">
        <h1>You&apos;re on the list</h1>
        {emailSent ? (
          <p>
            We sent a confirmation email to your inbox
            {params.clinic ? ` for ${params.clinic}` : ''}. One
            email when the clinic starts accepting — no newsletters, no spam.
            You can unsubscribe in one tap from any email we send.
          </p>
        ) : (
          <p>
            Your alert signup was recorded
            {params.clinic ? ` for ${params.clinic}` : ''}. The
            confirmation email is not sent yet — the site&apos;s email service
            is still being connected, and no email is collected or sent until
            then.
          </p>
        )}
        <p>
          <Link href="/">← Back to search</Link>
        </p>
      </div>
    </section>
  );
}
