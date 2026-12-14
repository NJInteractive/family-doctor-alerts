import { NextResponse } from 'next/server';
import { subscribeToAlerts } from '@/lib/alerts';
import { sendConfirmationEmail, isMailerConfigured } from '@/lib/mailer';
import { getSupabaseAdmin } from '@/lib/supabase';

/**
 * POST /api/alerts/subscribe
 * Body: { email, clinicId?: string | null, postalCode?: string | null, consent: boolean }
 *
 * Stores the subscription (Supabase) and, when the mailer is configured,
 * sends the confirmation email. When Supabase is not configured it answers
 * 503 — it never pretends the signup worked. When the mailer is not
 * configured the subscription is still stored and the response says the
 * confirmation email is pending.
 */
export async function POST(req: Request) {
  let body: { email?: unknown; clinicId?: unknown; postalCode?: unknown; consent?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email : '';
  const clinicId = typeof body.clinicId === 'string' && body.clinicId ? body.clinicId : null;
  const postalCode = typeof body.postalCode === 'string' && body.postalCode ? body.postalCode : null;
  const consent = body.consent === true;

  // Alerts exist only for Verified clinics. Unverified listings never flip
  // status (no portal login), so a subscription to one would wait forever.
  if (clinicId) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data: clinic } = await admin
        .from('clinics')
        .select('tier')
        .eq('id', clinicId)
        .maybeSingle();
      if (!clinic || clinic.tier !== 'verified') {
        return NextResponse.json(
          { ok: false, error: 'clinic_not_verified' },
          { status: 400 },
        );
      }
    }
  }

  const result = await subscribeToAlerts({ email, clinicId, postalCode, consent });

  if (!result.ok) {
    if (result.error === 'not_configured') {
      return NextResponse.json(
        { ok: false, error: 'not_configured', message: 'Alert signup is not connected yet.' },
        { status: 503 },
      );
    }
    if (result.error === 'consent_required') {
      return NextResponse.json({ ok: false, error: 'consent_required' }, { status: 400 });
    }
    if (result.error === 'invalid_email') {
      return NextResponse.json({ ok: false, error: 'invalid_email' }, { status: 400 });
    }
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }

  // Confirmation email: best effort, only when the mailer is configured.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const unsubscribeUrl = `${siteUrl}/api/alerts/unsubscribe?token=${result.unsubscribeToken}`;
  let emailSent = false;
  if (isMailerConfigured()) {
    // The confirmation names the clinic, never its database id.
    let clinicName = 'clinics in your area';
    if (clinicId) {
      const admin = getSupabaseAdmin();
      const { data: clinic } = admin
        ? await admin.from('clinics').select('name').eq('id', clinicId).maybeSingle()
        : { data: null };
      if (clinic?.name) clinicName = clinic.name;
    }
    const sent = await sendConfirmationEmail({
      to: email.trim().toLowerCase(),
      clinicName,
      unsubscribeUrl,
    });
    emailSent = sent.sent;
  }

  return NextResponse.json({ ok: true, subscriptionId: result.subscriptionId, emailSent });
}
