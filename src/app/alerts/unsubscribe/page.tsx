import Link from 'next/link';
import { getSubscriptionByToken } from '@/lib/alerts';
import UnsubscribeAction from '@/components/UnsubscribeAction';

export const dynamic = 'force-dynamic';

/**
 * One-tap unsubscribe landing page (Angad, Dec 15, 2026): clicking the
 * email link lands here and the page unsubscribes immediately, then
 * confirms clearly with an Undo button for accidental clicks. The
 * unsubscribe itself is submitted by the page after loading, not on
 * the link fetch, so mail scanners that pre-open links change nothing.
 */
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; done?: string; undone?: string }>;
}) {
  const params = await searchParams;
  const token = params.token ?? '';

  let state: 'active' | 'done' | 'already' | 'invalid' | 'undone' = 'invalid';
  let clinicName: string | null = null;
  if (params.undone === '1') {
    state = 'undone';
  } else if (params.done === '1') {
    state = 'done';
  } else if (token) {
    const sub = await getSubscriptionByToken(token);
    if (sub) {
      clinicName = sub.clinicName;
      state = sub.isActive ? 'active' : 'already';
    }
  }

  return (
    <section className="section">
      <div className="container prose">
        {state === 'undone' ? (
          <>
            <h1>Your alert is back on</h1>
            <p>
              No problem. We will email you when your clinic starts
              accepting new patients.
            </p>
          </>
        ) : state === 'active' ? (
          <UnsubscribeAction token={token} clinicName={clinicName} />
        ) : state === 'done' ? (
          <>
            <h1>You have been unsubscribed</h1>
            <p>
              You will not receive any more alert emails from us. If you
              change your mind, you can set a new alert anytime.
            </p>
          </>
        ) : state === 'already' ? (
          <>
            <h1>You are already unsubscribed</h1>
            <p>
              This alert
              {clinicName ? ` for ${clinicName}` : ''} is already switched
              off. You will not receive any more alert emails for it.
            </p>
          </>
        ) : (
          <>
            <h1>This unsubscribe link is not valid</h1>
            <p>
              The link may be incomplete. If you are still receiving alert
              emails, use the unsubscribe link in the most recent one.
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
