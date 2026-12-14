import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  sendRequestConfirmationEmail,
  sendRequestNotificationEmail,
} from '@/lib/mailer';
import {
  DECLINE_COOLDOWN_MONTHS,
  DOCTOR_PREFERENCES,
  HOUSEHOLD_SIZES,
  REQUEST_LANGUAGES,
} from '@/lib/requests';

/**
 * POST /api/requests
 * Body: { clinicId, name, email, phone?, postalArea, preferredLanguage,
 *         householdSize, consent: true, website? }
 *
 * A patient asks a Verified clinic to consider them. Only Verified clinics
 * that are Accepting or on Waitlist take requests — unverified listings have
 * no clinic behind them to review anything, and a Paused clinic has said
 * not now. The patient consents to sharing their contact details with the
 * chosen clinic. Structured context only (postal code area, language,
 * household size): no health information is collected and there is no
 * free-text field to put any in.
 *
 * One live request per (clinic, email): a repeat submission is answered as
 * already-requested, not duplicated, so the clinic's numbers stay honest.
 * The one exception is a decline older than the cooldown — circumstances
 * and capacity change, so that patient may ask again and the row resets.
 * `website` is a honeypot field real patients never fill in.
 */
export async function POST(req: Request) {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: 'not_configured', message: 'Requests are not connected yet.' },
      { status: 503 },
    );
  }

  let body: {
    clinicId?: unknown;
    name?: unknown;
    email?: unknown;
    phone?: unknown;
    postalArea?: unknown;
    preferredLanguage?: unknown;
    householdSize?: unknown;
    doctorPreference?: unknown;
    consent?: unknown;
    website?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  // Honeypot: silently accept so bots learn nothing, store nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return NextResponse.json({ ok: true });
  }

  const clinicId = typeof body.clinicId === 'string' ? body.clinicId : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  // Only the postal code area (first 3 characters) is ever stored, even if
  // the patient typed their full postal code.
  const postalArea =
    typeof body.postalArea === 'string'
      ? body.postalArea.replace(/\s+/g, '').toUpperCase().slice(0, 3)
      : '';
  const preferredLanguage =
    typeof body.preferredLanguage === 'string' ? body.preferredLanguage : '';
  const householdSize = typeof body.householdSize === 'string' ? body.householdSize : '';
  const doctorPreference =
    typeof body.doctorPreference === 'string' && body.doctorPreference
      ? body.doctorPreference
      : 'No preference';
  if (
    !clinicId ||
    name.length < 2 ||
    name.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    phone.length > 40 ||
    !/^[A-Z]\d[A-Z]$/.test(postalArea) ||
    !(REQUEST_LANGUAGES as readonly string[]).includes(preferredLanguage) ||
    !(HOUSEHOLD_SIZES as readonly string[]).includes(householdSize) ||
    !(DOCTOR_PREFERENCES as readonly string[]).includes(doctorPreference) ||
    body.consent !== true
  ) {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  const { data: clinic, error: clinicError } = await admin
    .from('clinics')
    .select('id, name, status, tier, contact_email')
    .eq('id', clinicId)
    .maybeSingle();
  if (clinicError || !clinic) {
    console.error('[requests] clinic lookup failed:', clinicError?.message ?? 'no clinic row');
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }
  if (clinic.tier !== 'verified' || (clinic.status !== 'accepting' && clinic.status !== 'waitlist')) {
    return NextResponse.json(
      { ok: false, error: 'not_taking_requests', message: 'This clinic is not taking requests right now.' },
      { status: 409 },
    );
  }

  const fields = {
    patient_name: name,
    patient_phone: phone || null,
    postal_area: postalArea,
    preferred_language: preferredLanguage,
    household_size: householdSize,
    doctor_preference: doctorPreference,
    consent_given_at: new Date().toISOString(),
  };

  const { data: existing, error: existingError } = await admin
    .from('patient_requests')
    .select('id, status, updated_at')
    .eq('clinic_id', clinicId)
    .eq('patient_email', email)
    .maybeSingle();
  if (existingError) {
    console.error('[requests] existing lookup failed:', existingError.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }

  if (existing) {
    const cooldownEnd = new Date(existing.updated_at);
    cooldownEnd.setMonth(cooldownEnd.getMonth() + DECLINE_COOLDOWN_MONTHS);
    const mayRetry = existing.status === 'declined' && new Date() >= cooldownEnd;
    if (!mayRetry) {
      return NextResponse.json({ ok: true, alreadyRequested: true, clinicName: clinic.name });
    }
    const { error: resetError } = await admin
      .from('patient_requests')
      .update({ ...fields, status: 'new', created_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', existing.id);
    if (resetError) {
      console.error('[requests] cooldown reset failed:', resetError.message);
      return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
    }
  } else {
    const { error: insertError } = await admin.from('patient_requests').insert({
      clinic_id: clinicId,
      patient_email: email,
      ...fields,
    });
    if (insertError) {
      console.error('[requests] insert failed:', insertError.message);
      return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
    }
  }

  // Emails are best effort: the request is saved either way and shows in
  // the clinic portal. A mail failure must not lose the request.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://family-doctor-alerts.vercel.app';
  try {
    if (clinic.contact_email) {
      await sendRequestNotificationEmail({
        to: clinic.contact_email,
        clinicName: clinic.name,
        patientName: name,
        patientEmail: email,
        patientPhone: phone || null,
        postalArea,
        preferredLanguage,
        householdSize,
        doctorPreference,
        portalUrl: `${siteUrl}/portal`,
      });
    }
    await sendRequestConfirmationEmail({ to: email, clinicName: clinic.name });
  } catch (err) {
    console.error('[requests] email send failed:', err);
  }

  return NextResponse.json({ ok: true, clinicName: clinic.name });
}
