'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ClinicStatus } from '@/lib/clinics';

/**
 * Clinic portal — login + status control.
 *
 * Auth is Supabase Auth (email + password; accounts are created by the site
 * owner for each clinic — see README "Adding the first real clinics").
 * The signed-in user must be linked to a clinic in the `clinic_admins`
 * table. Changing the status calls POST /api/portal/status, which verifies
 * the session server-side; flipping to Accepting queues alert emails for
 * that clinic's subscribers (sent only once the mailer is configured).
 *
 * Without Supabase configured, the portal shows a setup notice instead of a
 * fake login — it never pretends to work.
 */
export default function PortalPage() {
  const [sb, setSb] = useState<SupabaseClient | null>(null);
  const [configured, setConfigured] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [clinicId, setClinicId] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [status, setStatus] = useState<ClinicStatus>('accepting');
  const [queued, setQueued] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageIsError, setMessageIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  // Increments on every auth event (initial load, sign-in, token refresh).
  // The clinic load depends on it so a refresh that lands after the first
  // query re-runs the load with the fresh token.
  const [sessionNonce, setSessionNonce] = useState(0);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setConfigured(false);
      return;
    }
    const client = createClient(url, key);
    setSb(client);
    client.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
      setSessionNonce((n) => n + 1);
    });
    // Re-check the linked clinic whenever the session changes (sign-in,
    // sign-out, token refresh). Without this, a page loaded with a stale
    // token can show "not linked" even though the link exists, until reload.
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
      setSessionNonce((n) => n + 1);
    });
    return () => subscription.unsubscribe();
  }, []);

  const loadMyClinic = useCallback(async () => {
    if (!sb) return;
    const { data } = await sb.from('clinic_admins').select('clinic_id, clinics(name, status)').limit(1).single();
    if (data) {
      setClinicId(data.clinic_id as string);
      const c = data.clinics as unknown as { name: string; status: ClinicStatus } | null;
      if (c) {
        setClinicName(c.name);
        setStatus(c.status);
      }
    }
  }, [sb]);

  useEffect(() => {
    if (userEmail) loadMyClinic();
  }, [userEmail, loadMyClinic, sessionNonce]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!sb) return;
    setBusy(true);
    setMessage(null);
    const { error } = await sb.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setMessage(`Sign-in failed: ${error.message}`);
      return;
    }
    setUserEmail(email);
  }

  async function signOut() {
    await sb?.auth.signOut();
    setUserEmail(null);
    setClinicId('');
    setClinicName('');
  }

  async function changeStatus(next: ClinicStatus) {
    if (!sb) return;
    setBusy(true);
    setMessage(null);
    setMessageIsError(false);
    const { data: session } = await sb.auth.getSession();
    const token = session.session?.access_token;
    const res = await fetch('/api/portal/status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ clinicId, status: next }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMessageIsError(true);
      setMessage(data.error === 'not_configured'
        ? 'The clinic portal is not connected yet. Supabase is still being set up.'
        : data.error === 'forbidden'
          ? 'Your login is not linked to a clinic yet. Contact Family Doctor Alerts to link it.'
          : 'Could not update the status. Please try again.');
      return;
    }
    setStatus(next);
    setQueued(data.queued ?? 0);
    setMessage(
      next === 'accepting'
        ? `Status set to Accepting. ${data.queued ?? 0} alert email(s) queued for subscribers of this clinic.`
        : `Status set to ${next === 'waitlist' ? 'Waitlist' : 'Paused'}.`,
    );
  }

  if (!configured) {
    return (
      <section className="section">
        <div className="container">
          <h1>Clinic portal</h1>
          <p className="notice">
            The clinic portal is not connected yet. The database is still
            being set up. Clinic logins open once Supabase is configured (see
            the launch checklist).
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="container">
        <h1>Clinic portal</h1>
        {!userEmail ? (
          <div className="portal-card">
            <h2>Sign in</h2>
            <p>
              Clinic accounts are set up by Family Doctor Alerts. Use the
              email and password we gave your clinic.
            </p>
            <form onSubmit={signIn}>
              <label className="fine-print" htmlFor="portal-email">Email</label>
              <input
                id="portal-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
              <label className="fine-print" htmlFor="portal-password">Password</label>
              <input
                id="portal-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button className="btn btn-teal" type="submit" disabled={busy}>
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
            {message && <p className="form-msg err">{message}</p>}
          </div>
        ) : (
          <div className="portal-card">
            <p>
              Signed in as <strong>{userEmail}</strong>{' '}
              <button type="button" className="chip" onClick={signOut}>
                Sign out
              </button>
            </p>
            {clinicId ? (
              <>
                <h2>{clinicName}</h2>
                <p>
                  Current status:{' '}
                  <strong>
                    {status === 'accepting'
                      ? 'Accepting new patients'
                      : status === 'waitlist'
                        ? 'Waitlist open'
                        : status === 'paused'
                          ? 'Intake paused'
                          : 'Status not confirmed'}
                  </strong>
                </p>
                <p className="fine-print">
                  Changing your status updates your listing immediately.
                  Switching to Accepting queues one alert email per subscriber
                  waiting on your clinic.
                </p>
                <div className="status-buttons">
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={status === 'accepting'}
                    disabled={busy}
                    onClick={() => changeStatus('accepting')}
                  >
                    Accepting
                  </button>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={status === 'waitlist'}
                    disabled={busy}
                    onClick={() => changeStatus('waitlist')}
                  >
                    Waitlist
                  </button>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={status === 'paused'}
                    disabled={busy}
                    onClick={() => changeStatus('paused')}
                  >
                    Paused
                  </button>
                </div>
                {queued !== null && status === 'accepting' && (
                  <p className="form-msg ok">{queued} alert(s) queued.</p>
                )}
                {message && <p className={messageIsError ? 'form-msg err' : 'form-msg ok'}>{message}</p>}
              </>
            ) : (
              <p>
                Your login is not linked to a clinic yet. Contact Family
                Doctor Alerts and we will link it. Clinics are onboarded
                manually for now.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
