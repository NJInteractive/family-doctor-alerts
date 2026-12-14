import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  sendRequestConfirmationEmail,
  sendRequestNotificationEmail,
} from '@/lib/mailer';

/**
 * POST /api/requests
 * Body: { clinicId, name, email, phone?, consent: true, website? }
 *
 * A patient asks a Verified clinic to consider them. Only Verified clinics
 * that are Accepting or on Waitlist take requests — unverified listings have
 * no clinic behind them to review anything, and a Paused clinic has said
 * not now. The patient consents to sharing their contact details with the
 * chosen clinic; no health information is collected and there is no
 * free-text field to put any in.
 *
 * One request per (clinic, email): a repeat submission is answered as
 * already-requested, not duplicated, so the clinic's numbers stay honest.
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
  if (
    !clinicId ||
    name.length < 2 ||
    name.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    phone.length > 40 ||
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

  const { error: insertError } = await admin.from('patient_requests').insert({
    clinic_id: clinicId,
    patient_name: name,
    patient_email: email,
    patient_phone: phone || null,
    consent_given_at: new Date().toISOString(),
  });
  if (insertError) {
    // Unique (clinic_id, patient_email): they already asked. Say so kindly
    // instead of erroring, and do not count them twice.
    if (insertError.code === '23505') {
      return NextResponse.json({ ok: true, alreadyRequested: true, clinicName: clinic.name });
    }
    console.error('[requests] insert failed:', insertError.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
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
        portalUrl: `${siteUrl}/portal`,
      });
    }
    await sendRequestConfirmationEmail({ to: email, clinicName: clinic.name });
  } catch (err) {
    console.error('[requests] email send failed:', err);
  }

  return NextResponse.json({ ok: true, clinicName: clinic.name });
}
