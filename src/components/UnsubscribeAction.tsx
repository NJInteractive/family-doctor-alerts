'use client';

import { useEffect, useState } from 'react';

/**
 * Submits the unsubscribe as soon as the landing page loads, so the
 * patient experience stays one tap, while mail scanners that only
 * fetch the link (no JavaScript) change nothing.
 */
export default function UnsubscribeAction({
  token,
  clinicName,
}: {
  token: string;
  clinicName: string | null;
}) {
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/alerts/unsubscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({ token }),
    })
      .then(() => {
        if (!cancelled) setDone(true);
      })
      .catch(() => {
        if (!cancelled) setDone(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!done) {
    return (
      <>
        <h1>Unsubscribing…</h1>
        <form method="post" action="/api/alerts/unsubscribe">
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="btn btn-primary">
            Unsubscribe me
          </button>
        </form>
      </>
    );
  }

  return (
    <>
      <h1>You have been unsubscribed</h1>
      <p>
        {clinicName
          ? `You will not receive alert emails about ${clinicName} anymore. `
          : 'You will not receive any more alert emails from us. '}
        If you change your mind, you can set a new alert anytime.
      </p>
      <p>Clicked by mistake?</p>
      <form method="post" action="/api/alerts/resubscribe">
        <input type="hidden" name="token" value={token} />
        <button type="submit" className="btn btn-primary">
          Undo, keep my alert
        </button>
      </form>
    </>
  );
}
