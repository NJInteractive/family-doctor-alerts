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
  const [state, setState] = useState<'working' | 'done' | 'error'>('working');
  const [attempt, setAttempt] = useState(0);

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
      .then((res) => {
        if (!cancelled) setState(res.ok ? 'done' : 'error');
      })
      .catch(() => {
        if (!cancelled) setState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  if (state === 'error') {
    return (
      <>
        <h1>That did not go through</h1>
        <p>
          Something went wrong on our side and your alert is still on. Tap
          below to try again.
        </p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setState('working');
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
      </>
    );
  }

  if (state === 'working') {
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
