'use client';

import { useState } from 'react';
import type { Clinic } from '@/lib/clinics';
import { DOCTOR_PREFERENCES, HOUSEHOLD_SIZES, REQUEST_LANGUAGES } from '@/lib/requests';

/**
 * "Request enrolment" form on a Verified clinic card.
 *
 * The patient shares contact details (name, email, optional phone) with the
 * chosen clinic, on express consent. No health information is asked for and
 * there is no free-text field to put any in. The clinic reviews the request
 * in its portal and decides who to invite, waitlist, or decline — sending a
 * request never guarantees a doctor. Only Verified clinics that are
 * Accepting or on Waitlist show this form (enforced again server-side).
 */
export default function RequestForm({
  clinic,
  defaultOpen = false,
}: {
  clinic: Clinic;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [postalArea, setPostalArea] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('');
  const [householdSize, setHouseholdSize] = useState('');
  const [doctorPreference, setDoctorPreference] = useState('No preference');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(''); // honeypot, humans never see it
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  if (clinic.tier !== 'verified' || (clinic.status !== 'accepting' && clinic.status !== 'waitlist')) {
    return null;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!consent) {
      setMessage({
        kind: 'err',
        text: 'Please tick the consent box so we can share your contact details with the clinic.',
      });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clinicId: clinic.id, name, email, phone, postalArea, preferredLanguage, householdSize, doctorPreference, consent, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setMessage({
          kind: 'ok',
          text: data.alreadyRequested
            ? `You have already asked ${clinic.name} to consider you. The clinic has your details.`
            : `Your request has been sent to ${clinic.name}. The clinic reviews every request itself. We will email you as soon as the clinic responds.`,
        });
        setName('');
        setEmail('');
        setPhone('');
        setPostalArea('');
        setPreferredLanguage('');
        setHouseholdSize('');
        setDoctorPreference('No preference');
        setConsent(false);
      } else if (res.status === 503) {
        setMessage({
          kind: 'err',
          text: 'Requests are not connected yet. Your details were not saved. Please try again once requests are live.',
        });
      } else if (data.error === 'not_taking_requests') {
        setMessage({
          kind: 'err',
          text: 'This clinic is not taking requests right now. You can sign up for an alert instead.',
        });
      } else {
        setMessage({
          kind: 'err',
          text: 'Something went wrong sending your request. Please check your details and try again.',
        });
      }
    } catch {
      setMessage({ kind: 'err', text: 'Something went wrong. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="request-cta">
        <button type="button" className="btn btn-teal" onClick={() => setOpen(true)}>
          Request enrolment
        </button>
      </div>
    );
  }

  const idPrefix = `request-${clinic.id}`;
  return (
    <form className="alert-form request-form" onSubmit={onSubmit}>
      <label htmlFor={`${idPrefix}-name`} className="fine-print">
        Your name
      </label>
      <input
        id={`${idPrefix}-name`}
        type="text"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoComplete="name"
      />
      <label htmlFor={`${idPrefix}-email`} className="fine-print">
        Email address
      </label>
      <input
        id={`${idPrefix}-email`}
        type="email"
        required
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
      />
      <label htmlFor={`${idPrefix}-phone`} className="fine-print">
        Phone (optional)
      </label>
      <input
        id={`${idPrefix}-phone`}
        type="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        autoComplete="tel"
      />
      <label htmlFor={`${idPrefix}-postal`} className="fine-print">
        Postal code area (first 3 characters, for example M8V)
      </label>
      <input
        id={`${idPrefix}-postal`}
        type="text"
        required
        maxLength={7}
        placeholder="M8V"
        value={postalArea}
        onChange={(e) => setPostalArea(e.target.value)}
        autoComplete="postal-code"
      />
      <label htmlFor={`${idPrefix}-language`} className="fine-print">
        Preferred language
      </label>
      <select
        id={`${idPrefix}-language`}
        required
        value={preferredLanguage}
        onChange={(e) => setPreferredLanguage(e.target.value)}
      >
        <option value="" disabled>
          Choose a language
        </option>
        {REQUEST_LANGUAGES.map((lang) => (
          <option key={lang} value={lang}>
            {lang}
          </option>
        ))}
      </select>
      <label htmlFor={`${idPrefix}-household`} className="fine-print">
        Who is looking for a doctor?
      </label>
      <select
        id={`${idPrefix}-household`}
        required
        value={householdSize}
        onChange={(e) => setHouseholdSize(e.target.value)}
      >
        <option value="" disabled>
          Choose one
        </option>
        {HOUSEHOLD_SIZES.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
      <label htmlFor={`${idPrefix}-doctor-pref`} className="fine-print">
        Doctor preference (optional)
      </label>
      <select
        id={`${idPrefix}-doctor-pref`}
        value={doctorPreference}
        onChange={(e) => setDoctorPreference(e.target.value)}
      >
        {DOCTOR_PREFERENCES.map((pref) => (
          <option key={pref} value={pref}>
            {pref}
          </option>
        ))}
      </select>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <input
        type="text"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ display: 'none' }}
      />
      <label className="consent-row">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        <span>
          Share my name, contact details, postal code area, preferred language, household size and doctor preference with {clinic.name} so they can
          contact me about becoming a patient. I understand the clinic
          reviews every request itself and sending one does not guarantee a
          doctor. Please do not include medical details.
        </span>
      </label>
      <button className="btn btn-teal" type="submit" disabled={busy}>
        {busy ? 'Sending…' : 'Send request'}
      </button>
      {message && <p className={`form-msg ${message.kind}`}>{message.text}</p>}
    </form>
  );
}
