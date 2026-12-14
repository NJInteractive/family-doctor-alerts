import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { verifyClinicAdmin } from '@/lib/portal-auth';
import { sendRequestOutcomeEmail } from '@/lib/mailer';
import type { PatientRequestStatus } from '@/lib/requests';

/**
 * POST /api/portal/requests/status
 * Body: { clinicId, requestId, status: 'invited' | 'waitlisted' | 'declined' | 'new' }
 *
 * The clinic marks the outcome of a patient request. Caller must be signed
 * in and linked to the clinic; the request must belong to that clinic.
 *
 * On a change into invited / waitlisted / declined we email the patient the
 * outcome immediately, with the clinic's next-step instructions on an
 * invite and replies routed to the clinic. Re-clicking the same outcome
 * sends nothing, so patients never get duplicates. The email is best
 * effort: the outcome is saved either way.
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

  const { data: existing, error: existingError } = await admin
    .from('patient_requests')
    .select('id, status, patient_email')
    .eq('id', requestId)
    .eq('clinic_id', clinicId)
    .maybeSingle();
  if (existingError) {
    console.error('[portal] request lookup failed:', existingError.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 });
  }
  const previousStatus = existing.status as PatientRequestStatus;

  const { error: updateError } = await admin
    .from('patient_requests')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', requestId)
    .eq('clinic_id', clinicId);
  if (updateError) {
    console.error('[portal] request status update failed:', updateError.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }

  let emailed = false;
  if (status !== previousStatus && status !== 'new') {
    try {
      const { data: clinic } = await admin
        .from('clinics')
        .select('name, area, address_line, phone, next_steps, contact_email')
        .eq('id', clinicId)
        .maybeSingle();
      if (clinic) {
        const result = await sendRequestOutcomeEmail({
          to: existing.patient_email,
          clinicName: clinic.name,
          clinicArea: clinic.area,
          clinicAddress: clinic.address_line,
          clinicPhone: clinic.phone,
          nextSteps: clinic.next_steps,
          replyTo: clinic.contact_email,
          outcome: status,
        });
        emailed = result.sent;
      }
    } catch (err) {
      console.error('[portal] outcome email failed:', err);
    }
  }

  return NextResponse.json({ ok: true, requestId, status, emailed });
}
