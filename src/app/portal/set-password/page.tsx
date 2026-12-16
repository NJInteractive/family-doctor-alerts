'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase';

/**
 * Set-password page for clinic invite and password-reset links.
 * Supabase puts the session in the URL; the clinic chooses its password.
 */
export default function SetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => {
      setReady(Boolean(data.session));
    });
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (session) setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    if (password.length < 8) {
      setMessage('Use at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setMessage('Passwords do not match.');
      return;
    }
    setBusy(true);
    setMessage(null);
    const { error } = await sb.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMessage(`Could not set password: ${error.message}`);
      return;
    }
    setDone(true);
  }

  return (
    <section className="section">
      <div className="container">
        <h1>Set your password</h1>
        <div className="portal-card">
          {done ? (
            <>
              <p>Password set. You can now sign in to the clinic portal.</p>
              <p>
                <Link href="/portal">Go to clinic login</Link>
              </p>
            </>
          ) : !ready ? (
            <p>
              This link is invalid or has expired. Ask us to resend your
              invite, or use{' '}
              <Link href="/portal/forgot">forgot password</Link> on the
              clinic login page.
            </p>
          ) : (
            <form onSubmit={submit}>
              <label className="fine-print" htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
              <label className="fine-print" htmlFor="confirm-password">Confirm password</label>
              <input
                id="confirm-password"
                type="password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
              />
              <button className="btn btn-teal" type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Set password'}
              </button>
              {message && <p className="form-msg err">{message}</p>}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
