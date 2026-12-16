import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { sendClinicInviteEmail } from '@/lib/mailer';

/**
 * Owner-only claim verification.
 * GET  /api/owner/claims          list claims awaiting verification
 * POST /api/owner/claims          { claimId, action: 'verify' | 'reject' }
 * Both require header x-owner-secret matching OWNER_SECRET. When
 * OWNER_SECRET is not set, the endpoints are disabled.
 *
 * Verify: clinic becomes Verified and visible, contact email recorded,
 * portal account created, invite email sent so the clinic sets its own
 * password. Reject: claim marked rejected (subscription cancellation and
 * refund are handled in Stripe by the owner).
 */
function authorized(req: Request): boolean {
  const secret = process.env.OWNER_SECRET;
  return Boolean(secret) && req.headers.get('x-owner-secret') === secret;
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  const { data, error } = await admin
    .from('clinic_claims')
    .select('id, clinic_id, clinic_name, address_line, city, postal_code, contact_name, contact_email, contact_phone, status, created_at')
    .eq('status', 'pending_verification')
    .order('created_at', { ascending: true });
  if (error) return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  return NextResponse.json({ ok: true, claims: data ?? [] });
}

export async function POST(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const claimId = String(body.claimId ?? '');
  const action = String(body.action ?? '');
  if (!claimId || !['verify', 'reject'].includes(action)) {
    return NextResponse.json({ ok: false, error: 'bad_request' }, { status: 400 });
  }

  const { data: claim } = await admin
    .from('clinic_claims')
    .select('*')
    .eq('id', claimId)
    .maybeSingle();
  if (!claim || claim.status !== 'pending_verification') {
    return NextResponse.json({ ok: false, error: 'claim_not_pending' }, { status: 409 });
  }

  if (action === 'reject') {
    await admin
      .from('clinic_claims')
      .update({ status: 'rejected', updated_at: new Date().toISOString() })
      .eq('id', claimId);
    return NextResponse.json({ ok: true, rejected: true });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  // Clinic goes Verified and visible; contact email recorded for reports
  // and the trial check-in.
  if (claim.clinic_id) {
    await admin
      .from('clinics')
      .update({
        tier: 'verified',
        is_pending: false,
        contact_email: claim.contact_email,
        updated_at: new Date().toISOString(),
      })
      .eq('id', claim.clinic_id);
  }

  // Portal account + invite link so the clinic sets its own password.
  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
    type: 'invite',
    email: claim.contact_email,
    options: { redirectTo: `${siteUrl}/portal/set-password` },
  });
  if (linkError || !linkData?.user) {
    console.error('[owner] invite link failed', linkError);
    return NextResponse.json({ ok: false, error: 'invite_failed' }, { status: 500 });
  }

  if (claim.clinic_id) {
    await admin
      .from('clinic_admins')
      .upsert(
        { user_id: linkData.user.id, clinic_id: claim.clinic_id },
        { onConflict: 'user_id,clinic_id' },
      );
  }

  const inviteUrl = linkData.properties?.action_link ?? '';
  const emailResult = inviteUrl
    ? await sendClinicInviteEmail({
        to: claim.contact_email,
        clinicName: claim.clinic_name,
        inviteUrl,
      })
    : { sent: false };

  await admin
    .from('clinic_claims')
    .update({ status: 'verified', updated_at: new Date().toISOString() })
    .eq('id', claimId);

  return NextResponse.json({ ok: true, verified: true, inviteEmailSent: emailResult.sent });
}
