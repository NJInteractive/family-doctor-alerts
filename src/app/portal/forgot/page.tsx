'use client';

import { useState } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase';

/** Forgot password: emails a reset link to the clinic login email. */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    await sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/portal/set-password`,
    });
    setBusy(false);
    setSent(true);
  }

  return (
    <section className="section">
      <div className="container">
        <h1>Forgot password</h1>
        <div className="portal-card">
          {sent ? (
            <p>
              If that email has a clinic account, a reset link is on its
              way. Check your inbox.
            </p>
          ) : (
            <form onSubmit={submit}>
              <p>Enter your clinic login email and we will send a reset link.</p>
              <label className="fine-print" htmlFor="forgot-email">Email</label>
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
              <button className="btn btn-teal" type="submit" disabled={busy}>
                {busy ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
          )}
          <p>
            <Link href="/portal">← Back to clinic login</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
