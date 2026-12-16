'use client';

import { useState } from 'react';

interface Claim {
  id: string;
  clinic_name: string;
  address_line: string | null;
  city: string | null;
  postal_code: string | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  created_at: string;
}

/** Owner page: verify or reject clinic claims. Secret stays in this tab. */
export default function OwnerPage() {
  const [secret, setSecret] = useState('');
  const [claims, setClaims] = useState<Claim[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await fetch('/api/owner/claims', {
      headers: { 'x-owner-secret': secret },
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMessage(
        res.status === 401
          ? 'Wrong secret, or OWNER_SECRET is not set in Vercel yet.'
          : 'Could not load claims.',
      );
      return;
    }
    setClaims(data.claims ?? []);
  }

  async function act(claimId: string, action: 'verify' | 'reject') {
    setBusy(true);
    setMessage(null);
    const res = await fetch('/api/owner/claims', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-owner-secret': secret },
      body: JSON.stringify({ claimId, action }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMessage(`Action failed: ${data.error ?? res.status}`);
      return;
    }
    setClaims((prev) => (prev ?? []).filter((c) => c.id !== claimId));
    setMessage(
      action === 'verify'
        ? `Verified. Invite email ${data.inviteEmailSent ? 'sent' : 'NOT sent, check mailer'}.`
        : 'Claim rejected. Cancel the subscription in Stripe if one exists.',
    );
  }

  return (
    <section className="section">
      <div className="container">
        <h1>Owner: clinic claims</h1>
        {claims === null ? (
          <div className="portal-card">
            <form onSubmit={load}>
              <label className="fine-print" htmlFor="owner-secret">Owner secret</label>
              <input
                id="owner-secret"
                type="password"
                required
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                autoComplete="current-password"
              />
              <button className="btn btn-teal" type="submit" disabled={busy}>
                {busy ? 'Loading…' : 'Load pending claims'}
              </button>
            </form>
            {message && <p className="form-msg err">{message}</p>}
          </div>
        ) : (
          <>
            {message && <p className="form-msg">{message}</p>}
            {claims.length === 0 ? (
              <p>No claims waiting for verification.</p>
            ) : (
              claims.map((c) => (
                <div className="portal-card" key={c.id}>
                  <h2>{c.clinic_name}</h2>
                  <p>
                    {[c.address_line, c.city, c.postal_code].filter(Boolean).join(', ')}
                    <br />
                    {c.contact_name} · {c.contact_email} · {c.contact_phone}
                    <br />
                    Claimed {new Date(c.created_at).toLocaleString('en-CA')}
                  </p>
                  <p>
                    <button
                      type="button"
                      className="btn btn-teal"
                      disabled={busy}
                      onClick={() => act(c.id, 'verify')}
                    >
                      Verify and send invite
                    </button>{' '}
                    <button
                      type="button"
                      className="chip"
                      disabled={busy}
                      onClick={() => act(c.id, 'reject')}
                    >
                      Reject
                    </button>
                  </p>
                </div>
              ))
            )}
          </>
        )}
      </div>
    </section>
  );
}
