import Link from 'next/link';
import { getSubscriptionByToken, unsubscribeByToken } from '@/lib/alerts';

export const dynamic = 'force-dynamic';

/**
 * One-tap unsubscribe landing page (Angad, Dec 15, 2026): clicking the
 * email link unsubscribes immediately and this page confirms it clearly,
 * instead of silently dropping the patient on the home page.
 */
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; done?: string; undone?: string }>;
}) {
  const params = await searchParams;
  const token = params.token ?? '';

  let state: 'done' | 'already' | 'invalid' | 'undone' = 'invalid';
  let clinicName: string | null = null;
  if (params.undone === '1') {
    state = 'undone';
  } else if (params.done === '1') {
    state = 'done';
  } else if (token) {
    const sub = await getSubscriptionByToken(token);
    if (sub) {
      clinicName = sub.clinicName;
      if (sub.isActive) {
        await unsubscribeByToken(token);
        state = 'done';
      } else {
        state = 'already';
      }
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
        ) : state === 'done' ? (
          <>
            <h1>You have been unsubscribed</h1>
            <p>
              {clinicName
                ? `You will not receive alert emails about ${clinicName} anymore. `
                : 'You will not receive any more alert emails from us. '}
              If you change your mind, you can set a new alert anytime.
            </p>
            {token ? (
              <>
                <p>Clicked by mistake?</p>
                <form method="post" action="/api/alerts/resubscribe">
                  <input type="hidden" name="token" value={token} />
                  <button type="submit" className="btn btn-primary">
                    Undo, keep my alert
                  </button>
                </form>
              </>
            ) : null}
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
