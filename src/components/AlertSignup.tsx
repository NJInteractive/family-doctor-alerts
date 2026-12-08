'use client';

import { useState } from 'react';
import type { Clinic } from '@/lib/clinics';

/**
 * Alert signup form. CASL: express consent is required — the form cannot be
 * submitted without the checkbox. One email when the chosen clinic starts
 * accepting; no newsletters, no spam; unsubscribe in one tap.
 *
 * On submit it calls POST /api/alerts/subscribe. When the backend is not
 * configured (no Supabase yet) the API answers 503 and the form says so
 * plainly instead of pretending the signup worked.
 */
export default function AlertSignup({
  clinics,
  defaultClinicId,
}: {
  clinics: Clinic[];
  defaultClinicId?: string;
}) {
  const [email, setEmail] = useState('');
  const [clinicId, setClinicId] = useState(defaultClinicId ?? '');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!consent) {
      setMessage({ kind: 'err', text: 'Please tick the consent box so we can email you the alert.' });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/alerts/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, clinicId: clinicId || null, consent }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        const clinic = clinics.find((c) => c.id === clinicId);
        setMessage({
          kind: 'ok',
          text: `You're on the list${clinic ? ` for ${clinic.name}` : ''} — in the live version, your confirmation email would be on its way.`,
        });
        setEmail('');
      } else if (res.status === 503) {
        setMessage({
          kind: 'err',
          text: 'Alert signup is not connected yet — the email service is still being set up. Your address was not saved. Please try again once alerts are live.',
        });
      } else {
        setMessage({
          kind: 'err',
          text: data.error === 'consent_required'
            ? 'Please tick the consent box so we can email you the alert.'
            : data.error === 'invalid_email'
              ? 'That email address does not look right — please check it and try again.'
              : 'Something went wrong saving your alert. Please try again.',
        });
      }
    } catch {
      setMessage({ kind: 'err', text: 'Something went wrong. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="alert-form" onSubmit={onSubmit}>
      <label htmlFor="alert-email" className="fine-print">
        Email address
      </label>
      <input
        id="alert-email"
        type="email"
        required
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
      />
      <label htmlFor="alert-clinic" className="fine-print">
        Clinic (or leave blank for any clinic in your area)
      </label>
      <select
        id="alert-clinic"
        value={clinicId}
        onChange={(e) => setClinicId(e.target.value)}
      >
        <option value="">Any clinic near me</option>
        {clinics.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} — {c.area}
          </option>
        ))}
      </select>
      <label className="consent-row">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        <span>
          Yes — email me once when this clinic starts accepting new patients.
          I understand I can unsubscribe in one tap at any time, and that
          joining this list does not guarantee a doctor.
        </span>
      </label>
      <button className="btn btn-teal" type="submit" disabled={busy}>
        {busy ? 'Saving…' : 'Alert me'}
      </button>
      {message && <p className={`form-msg ${message.kind}`}>{message.text}</p>}
      <p className="fine-print">
        Prototype demo — submitting shows the confirmation state only; no email
        is collected or sent until the alert service is connected.
      </p>
    </form>
  );
}
