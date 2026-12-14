import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { verifyClinicAdmin } from '@/lib/portal-auth';
import { getClinicNumbers, monthWindow, type PatientRequest } from '@/lib/requests';

/**
 * GET /api/portal/requests?clinicId=<id>
 *
 * The clinic's request inbox plus its numbers for the current month.
 * Caller must be signed in and linked to the clinic (see portal-auth).
 * Requests are returned newest first, capped at 200; the counts cover the
 * full history regardless of the cap.
 */
export async function GET(req: Request) {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }

  const clinicId = new URL(req.url).searchParams.get('clinicId') ?? '';
  if (!clinicId) {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  const auth = await verifyClinicAdmin(admin, req, clinicId);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const window = monthWindow(new Date());
  const [{ data: rows, error: rowsError }, numbers] = await Promise.all([
    admin
      .from('patient_requests')
      .select('id, clinic_id, patient_name, patient_email, patient_phone, postal_area, preferred_language, household_size, doctor_preference, status, created_at')
      .eq('clinic_id', clinicId)
      .order('created_at', { ascending: false })
      .limit(200),
    getClinicNumbers(admin, clinicId, window),
  ]);
  if (rowsError) {
    console.error('[portal] requests load failed:', rowsError.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }

  const requests: PatientRequest[] = (rows ?? []).map((r) => ({
    id: r.id,
    clinicId: r.clinic_id,
    patientName: r.patient_name,
    patientEmail: r.patient_email,
    patientPhone: r.patient_phone,
    postalArea: r.postal_area,
    preferredLanguage: r.preferred_language,
    householdSize: r.household_size,
    doctorPreference: r.doctor_preference,
    status: r.status,
    createdAt: r.created_at,
  }));

  return NextResponse.json({
    ok: true,
    monthLabel: window.label,
    numbers,
    requests,
  });
}
