import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { verifyClinicAdmin } from '@/lib/portal-auth';

/**
 * POST /api/portal/clinic-details
 * Body: { clinicId, phone?, nextSteps? }
 *
 * The clinic sets the phone number and next-step instructions shown to
 * patients it invites ("call us at ... to book a meet-and-greet"). These
 * go into the outcome email we send on the clinic's behalf. Caller must be
 * signed in and linked to the clinic.
 */
export async function POST(req: Request) {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }

  let body: { clinicId?: unknown; phone?: unknown; nextSteps?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }
  const clinicId = typeof body.clinicId === 'string' ? body.clinicId : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const nextSteps = typeof body.nextSteps === 'string' ? body.nextSteps.trim() : '';
  if (!clinicId || phone.length > 40 || nextSteps.length > 1000) {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  const auth = await verifyClinicAdmin(admin, req, clinicId);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const { error: updateError } = await admin
    .from('clinics')
    .update({
      phone: phone || null,
      next_steps: nextSteps || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', clinicId);
  if (updateError) {
    console.error('[portal] clinic details update failed:', updateError.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, clinicId });
}
