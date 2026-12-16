'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ClinicStatus } from '@/lib/clinics';
import type { ClinicNumbers, PatientRequest, PatientRequestStatus } from '@/lib/requests';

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
  const [clinicLoaded, setClinicLoaded] = useState(false);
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
  // Patient requests inbox + monthly numbers (attribution: every request
  // here came through Family Doctor Alerts).
  const [requests, setRequests] = useState<PatientRequest[]>([]);
  const [numbers, setNumbers] = useState<ClinicNumbers | null>(null);
  const [monthLabel, setMonthLabel] = useState('');
  // Shown to patients the clinic invites, in the outcome email.
  const [clinicPhone, setClinicPhone] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [clinicCity, setClinicCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [detailsSaved, setDetailsSaved] = useState(false);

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
    const { data } = await sb.from('clinic_admins').select('clinic_id, clinics(name, status, phone, next_steps, address_line, area, postal_code)').limit(1).single();
    if (data) {
      setClinicId(data.clinic_id as string);
      const c = data.clinics as unknown as {
        name: string;
        status: ClinicStatus;
        phone: string | null;
        next_steps: string | null;
        address_line: string | null;
        area: string | null;
        postal_code: string | null;
      } | null;
      if (c) {
        setClinicName(c.name);
        setStatus(c.status);
        setClinicPhone(c.phone ?? '');
        setNextSteps(c.next_steps ?? '');
        setAddressLine(c.address_line ?? '');
        setClinicCity(c.area ?? '');
        setPostalCode(c.postal_code ?? '');
      }
    }
    // Only after a load attempt may the page claim "not linked"; before
    // that it shows a loading line instead of flashing a false warning.
    setClinicLoaded(true);
  }, [sb]);

  useEffect(() => {
    if (userEmail) loadMyClinic();
  }, [userEmail, loadMyClinic, sessionNonce]);

  const loadRequests = useCallback(async () => {
    if (!sb || !clinicId) return;
    const { data: session } = await sb.auth.getSession();
    const token = session.session?.access_token;
    const res = await fetch(`/api/portal/requests?clinicId=${encodeURIComponent(clinicId)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      setRequests(data.requests ?? []);
      setNumbers(data.numbers ?? null);
      setMonthLabel(data.monthLabel ?? '');
    }
  }, [sb, clinicId]);

  useEffect(() => {
    if (clinicId) loadRequests();
  }, [clinicId, loadRequests, sessionNonce]);

  async function markRequest(requestId: string, next: PatientRequestStatus) {
    if (!sb) return;
    const { data: session } = await sb.auth.getSession();
    const token = session.session?.access_token;
    const res = await fetch('/api/portal/requests/status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ clinicId, requestId, status: next }),
    });
    if (res.ok) {
      setRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: next } : r)),
      );
    }
  }

  async function saveDetails() {
    if (!sb) return;
    setBusy(true);
    setDetailsSaved(false);
    const { data: session } = await sb.auth.getSession();
    const token = session.session?.access_token;
    const res = await fetch('/api/portal/clinic-details', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ clinicId, phone: clinicPhone, nextSteps, addressLine, city: clinicCity, postalCode }),
    });
    setBusy(false);
    if (res.ok) setDetailsSaved(true);
  }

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
    setClinicLoaded(false);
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
              Clinic accounts are created after we verify your claim. Use
              the email from your claim and the password you set.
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
            <p>
              <a href="/portal/forgot">Forgot password?</a>
            </p>
          </div>
        ) : (
          <div className="portal-card portal-wide">
            <p>
              Signed in as <strong>{userEmail}</strong>
              <span style={{ display: 'block', marginTop: '0.5rem' }}>
                <button type="button" className="chip" onClick={signOut}>
                  Sign out
                </button>
              </span>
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

                {numbers && (
                  <>
                    <h3>Your numbers{monthLabel ? `, ${monthLabel}` : ''}</h3>
                    <div className="numbers-grid">
                      <div className="number-box">
                        <div className="n">{numbers.requestsThisMonth}</div>
                        <div className="l">Patient requests this month</div>
                      </div>
                      <div className="number-box">
                        <div className="n">{numbers.requestsTotal}</div>
                        <div className="l">Patient requests all time</div>
                      </div>
                      <div className="number-box">
                        <div className="n">{numbers.alertSubscribers}</div>
                        <div className="l">Patients waiting for your alerts</div>
                      </div>
                      <div className="number-box">
                        <div className="n">{numbers.alertsSentThisMonth}</div>
                        <div className="l">Alert emails sent this month</div>
                      </div>
                    </div>
                    <p className="fine-print">
                      Every request below came through Family Doctor Alerts.
                      We also email these numbers to your clinic at the start
                      of each month.
                    </p>
                  </>
                )}

                <h3>Clinic details</h3>
                <label className="fine-print" htmlFor="clinic-address">Street address</label>
                <input
                  id="clinic-address"
                  type="text"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder="123 Main St, Suite 4"
                  autoComplete="street-address"
                />
                <label className="fine-print" htmlFor="clinic-city">City</label>
                <input
                  id="clinic-city"
                  type="text"
                  value={clinicCity}
                  onChange={(e) => setClinicCity(e.target.value)}
                  placeholder="Mississauga"
                  autoComplete="address-level2"
                />
                <label className="fine-print" htmlFor="clinic-postal">Postal code</label>
                <input
                  id="clinic-postal"
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="L5N 8A6"
                  autoComplete="postal-code"
                />
                <label className="fine-print" htmlFor="clinic-phone">Clinic phone</label>
                <input
                  id="clinic-phone"
                  type="tel"
                  value={clinicPhone}
                  onChange={(e) => setClinicPhone(e.target.value)}
                  placeholder="416-555-0100"
                  autoComplete="tel"
                />
                <h3>When you invite a patient</h3>
                <p className="fine-print">
                  Marking a request Invited, Waitlisted or Declined emails
                  the patient the outcome right away. On an invite, the
                  email includes your phone number and next steps below,
                  so the patient contacts your clinic directly.
                </p>
                <label className="fine-print" htmlFor="clinic-next-steps">
                  Next steps for invited patients
                </label>
                <textarea
                  id="clinic-next-steps"
                  value={nextSteps}
                  onChange={(e) => setNextSteps(e.target.value)}
                  placeholder="Call us to book a meet-and-greet. Please bring your health card."
                  rows={4}
                  style={{ width: '100%', resize: 'vertical' }}
                />
                <div style={{ marginTop: '1rem', marginBottom: '1.5rem' }}>
                  <button type="button" className="btn btn-teal" disabled={busy} onClick={saveDetails}>
                    {busy ? 'Saving…' : 'Save details'}
                  </button>
                </div>
                {detailsSaved && <p className="form-msg ok">Saved.</p>}

                <h3>Patient requests</h3>
                {requests.length === 0 ? (
                  <p className="fine-print">
                    No requests yet. When a patient asks to join your clinic
                    through Family Doctor Alerts, they will appear here and
                    we will email your clinic.
                  </p>
                ) : (
                  requests.map((r) => (
                    <div className="request-row" key={r.id}>
                      <div className="who">{r.patientName}</div>
                      <div className="meta">
                        {r.patientEmail}
                        {r.patientPhone ? ` · ${r.patientPhone}` : ''} ·{' '}
                        {new Date(r.createdAt).toLocaleDateString('en-CA', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                        {(r.postalArea || r.preferredLanguage || r.householdSize) && (
                          <>
                            <br />
                            {[
                              r.postalArea ? `Postal area ${r.postalArea}` : null,
                              r.preferredLanguage,
                              r.householdSize,
                              r.doctorPreference && r.doctorPreference !== 'No preference'
                                ? r.doctorPreference
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </>
                        )}
                      </div>
                      <div className="status-buttons">
                        {(
                          [
                            ['invited', 'Invited'],
                            ['waitlisted', 'Waitlisted'],
                            ['declined', 'Declined'],
                          ] as [PatientRequestStatus, string][]
                        ).map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            className="chip"
                            aria-pressed={r.status === value}
                            onClick={() => markRequest(r.id, value)}
                          >
                            {label}
                          </button>
                        ))}
                        {r.status === 'new' && <span className="fine-print">New request</span>}
                      </div>
                    </div>
                  ))
                )}
              </>
            ) : clinicLoaded ? (
              <p>
                Your login is not linked to a clinic yet. Contact Family
                Doctor Alerts and we will link it. Clinics are onboarded
                manually for now.
              </p>
            ) : (
              <p className="fine-print">Loading your clinic…</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
