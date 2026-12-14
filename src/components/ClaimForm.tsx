'use client';

import { useState } from 'react';

/**
 * Claim form: an existing unverified listing (clinicId + name fixed) or a
 * brand-new clinic. Submit records the claim and hands off to Stripe
 * checkout. Verification happens after payment, before the Verified
 * badge and login switch on.
 */
export default function ClaimForm({
  clinicId,
  clinicName,
}: {
  clinicId?: string;
  clinicName?: string;
}) {
  const [name, setName] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle');
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState('sending');
    setError('');
    try {
      const res = await fetch('/api/claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clinicId,
          clinicName: name,
          addressLine,
          city,
          postalCode,
          contactName,
          contactEmail,
          contactPhone,
          consent,
          website,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data.url) {
        setState('error');
        setError(
          data?.message ??
            'Something went wrong starting your claim. Please check the form and try again.',
        );
        return;
      }
      window.location.href = data.url;
    } catch {
      setState('error');
      setError('Something went wrong starting your claim. Please try again.');
    }
  }

  return (
    <form className="alert-form" onSubmit={onSubmit}>
      {clinicId ? (
        <p>
          Claiming: <strong>{clinicName}</strong>
        </p>
      ) : (
        <>
          <label htmlFor="claim-clinic-name" className="fine-print">
            Clinic name
          </label>
          <input
            id="claim-clinic-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="organization"
          />
          <label htmlFor="claim-address" className="fine-print">
            Street address
          </label>
          <input
            id="claim-address"
            type="text"
            required
            value={addressLine}
            onChange={(e) => setAddressLine(e.target.value)}
            autoComplete="street-address"
          />
          <label htmlFor="claim-city" className="fine-print">
            City
          </label>
          <input
            id="claim-city"
            type="text"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            autoComplete="address-level2"
          />
          <label htmlFor="claim-postal" className="fine-print">
            Postal code
          </label>
          <input
            id="claim-postal"
            type="text"
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            autoComplete="postal-code"
          />
        </>
      )}
      <label htmlFor="claim-contact-name" className="fine-print">
        Your name
      </label>
      <input
        id="claim-contact-name"
        type="text"
        required
        value={contactName}
        onChange={(e) => setContactName(e.target.value)}
        autoComplete="name"
      />
      <label htmlFor="claim-contact-email" className="fine-print">
        Work email
      </label>
      <input
        id="claim-contact-email"
        type="email"
        required
        value={contactEmail}
        onChange={(e) => setContactEmail(e.target.value)}
        autoComplete="email"
      />
      <label htmlFor="claim-contact-phone" className="fine-print">
        Clinic phone number
      </label>
      <input
        id="claim-contact-phone"
        type="tel"
        required
        value={contactPhone}
        onChange={(e) => setContactPhone(e.target.value)}
        autoComplete="tel"
      />
      {/* Honeypot: hidden from people, filled in by bots. */}
      <input
        type="text"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: 'absolute', left: '-9999px', width: 1, height: 1 }}
      />
      <label className="fine-print" style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        <span>
          I work at this clinic and am authorized to claim its listing. I
          agree to the{' '}
          <a href="/terms" target="_blank" rel="noreferrer">
            clinic terms
          </a>
          . I understand the Verified pilot is free for 2 months, then
          $159/month billed automatically until cancelled, and that my claim
          is verified before the Verified badge and clinic login go live.
        </span>
      </label>
      {state === 'error' && (
        <p className="fine-print" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-teal" disabled={state === 'sending'}>
        {state === 'sending' ? 'Starting checkout…' : 'Claim your clinic: start 2 months free'}
      </button>
      <p className="fine-print">
        Next step is secure checkout with Stripe. Nothing is charged today,
        and you can cancel anytime.
      </p>
    </form>
  );
}
