import Link from 'next/link';
import { getSubscriptionByToken } from '@/lib/alerts';

export const dynamic = 'force-dynamic';

/**
 * Unsubscribe confirmation page (Angad, Dec 15, 2026). The email link
 * lands here first and asks, instead of unsubscribing silently and
 * dropping the patient on the home page. This also stops mail scanners
 * that pre-open links from unsubscribing people by accident.
 */
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; done?: string }>;
}) {
  const params = await searchParams;
  const token = params.token ?? '';
  const done = params.done === '1';
  const sub = token && !done ? await getSubscriptionByToken(token) : null;

  return (
    <section className="section">
      <div className="container prose">
        {done ? (
          <>
            <h1>You are unsubscribed</h1>
            <p>
              You will not receive any more alert emails from us. If you
              change your mind, you can set a new alert anytime.
            </p>
          </>
        ) : !token || !sub ? (
          <>
            <h1>This unsubscribe link is not valid</h1>
            <p>
              The link may be incomplete or already used. If you are still
              receiving alert emails, use the unsubscribe link in the most
              recent one.
            </p>
          </>
        ) : !sub.isActive ? (
          <>
            <h1>You are already unsubscribed</h1>
            <p>
              This alert
              {sub.clinicName ? ` for ${sub.clinicName}` : ''} is already
              switched off. You will not receive any more alert emails for
              it.
            </p>
          </>
        ) : (
          <>
            <h1>Do you want to unsubscribe?</h1>
            <p>
              You are set to receive an email when{' '}
              {sub.clinicName ?? 'your chosen clinic'} starts accepting new
              patients. If you unsubscribe, we will not email you about it.
            </p>
            <form method="post" action="/api/alerts/unsubscribe">
              <input type="hidden" name="token" value={token} />
              <button type="submit" className="btn btn-primary">
                Yes, unsubscribe me
              </button>
            </form>
            <p>
              Changed your mind? Just close this page. Your alert stays on.
            </p>
          </>
        )}
        <p>
          <Link href="/">← Back to search</Link>
        </p>
      </div>
    </section>
  );
}
