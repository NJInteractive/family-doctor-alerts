import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { processAlertQueue, queueAlertsForClinic } from '@/lib/alerts';
import type { ClinicStatus } from '@/lib/clinics';

/**
 * POST /api/portal/status
 * Body: { clinicId, status: 'accepting' | 'waitlist' | 'paused' }
 *
 * The caller must be signed in (Supabase Auth) and linked to the clinic in
 * the `clinic_admins` table. The session token comes in as
 * `Authorization: Bearer <access_token>` and is verified server-side.
 *
 * Flipping INTO Accepting from another status queues one alert email per
 * active subscriber of that clinic and sends immediately (best effort; the
 * daily cron backstop retries anything left pending). Re-saving Accepting
 * while already Accepting queues nothing, so subscribers never get a
 * duplicate alert for the same opening. Until the mailer is configured the
 * rows simply stay pending — nothing is sent, nothing is lost.
 */
const VALID_STATUSES: ClinicStatus[] = ['accepting', 'waitlist', 'paused'];

export async function POST(req: Request) {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: 'not_configured', message: 'Clinic portal is not connected yet.' },
      { status: 503 },
    );
  }

  const authHeader = req.headers.get('authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) {
    console.error('[portal] getUser failed:', userError?.message ?? 'no user returned');
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  let body: { clinicId?: unknown; status?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  const clinicId = typeof body.clinicId === 'string' ? body.clinicId : '';
  const status = body.status as ClinicStatus;
  if (!clinicId || !VALID_STATUSES.includes(status)) {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  // The user must be linked to this clinic.
  const { data: link, error: linkError } = await admin
    .from('clinic_admins')
    .select('clinic_id')
    .eq('user_id', userData.user.id)
    .eq('clinic_id', clinicId)
    .maybeSingle();
  if (linkError || !link) {
    console.error('[portal] link check failed:', linkError?.message ?? 'no link row');
    return NextResponse.json(
      { ok: false, error: 'forbidden', message: 'Your login is not linked to this clinic.' },
      { status: 403 },
    );
  }

  // Read the current status first: alerts queue only on the transition
  // INTO Accepting, never on a re-save of Accepting.
  const { data: current, error: currentError } = await admin
    .from('clinics')
    .select('status')
    .eq('id', clinicId)
    .maybeSingle();
  if (currentError || !current) {
    console.error('[portal] clinic lookup failed:', currentError?.message ?? 'no clinic row');
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }
  const previousStatus = current.status as ClinicStatus;

  const { error: updateError } = await admin
    .from('clinics')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', clinicId);
  if (updateError) {
    console.error('[portal] status update failed:', updateError.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }

  let queued = 0;
  let sent = 0;
  if (status === 'accepting' && previousStatus !== 'accepting') {
    queued = await queueAlertsForClinic(clinicId);
    if (queued > 0) {
      // Send now, not at the next cron run. Best effort: a send failure
      // leaves rows pending/failed for the cron backstop and must not fail
      // the clinic's status change, which has already saved.
      try {
        const result = await processAlertQueue();
        sent = result.sent;
      } catch (err) {
        console.error('[portal] immediate alert send failed:', err);
      }
    }
  }

  return NextResponse.json({ ok: true, clinicId, status, queued, sent });
}
