import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

// One-time test clinic cleanup (Dec 16, 2026). Remove after use.
const TOKEN = 'd6056cad43c4ed22bb718eaaf33531bf';
export async function POST(req: Request) {
  if (req.headers.get('x-import-token') !== TOKEN) return NextResponse.json({ ok: false }, { status: 403 });
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ ok: false }, { status: 503 });
  const { data: targets } = await admin.from('clinics').select('id,name').in('name', ['ABC', 'Test Claim Clinic']);
  const ids = (targets ?? []).map((c) => c.id);
  const result: Record<string, unknown> = { clinics: targets };
  for (const table of ['patient_requests', 'alert_subscriptions', 'alert_queue', 'clinic_admins', 'subscriptions', 'clinic_claims']) {
    const { error, count } = await admin.from(table).delete({ count: 'exact' }).in('clinic_id', ids);
    result[table] = error ? error.message : count;
  }
  const { error, count } = await admin.from('clinics').delete({ count: 'exact' }).in('id', ids);
  result.deletedClinics = error ? error.message : count;
  return NextResponse.json({ ok: true, result });
}
