import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { verifyClinicAdmin } from '@/lib/portal-auth';
import type { PatientRequestStatus } from '@/lib/requests';

/**
 * POST /api/portal/requests/status
 * Body: { clinicId, requestId, status: 'invited' | 'waitlisted' | 'declined' | 'new' }
 *
 * The clinic marks the outcome of a patient request. Caller must be signed
 * in and linked to the clinic; the request must belong to that clinic.
 */
const VALID: PatientRequestStatus[] = ['new', 'invited', 'waitlisted', 'declined'];

export async function POST(req: Request) {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }

  let body: { clinicId?: unknown; requestId?: unknown; status?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }
  const clinicId = typeof body.clinicId === 'string' ? body.clinicId : '';
  const requestId = typeof body.requestId === 'string' ? body.requestId : '';
  const status = body.status as PatientRequestStatus;
  if (!clinicId || !requestId || !VALID.includes(status)) {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  const auth = await verifyClinicAdmin(admin, req, clinicId);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const { data: updated, error: updateError } = await admin
    .from('patient_requests')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', requestId)
    .eq('clinic_id', clinicId)
    .select('id')
    .maybeSingle();
  if (updateError) {
    console.error('[portal] request status update failed:', updateError.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }
  if (!updated) {
    return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, requestId, status });
}
