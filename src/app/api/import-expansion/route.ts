import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

// One-time restore (Dec 16, 2026). Retire after use.
const TOKEN = '09e9d12986fa8e56ec847f300a677164';
const ROWS = [{"id": "scarborough-academic-family-health-team-overlea-blvd-site-to", "postal_code": "M4H 1C3", "latitude": 43.7059, "longitude": -79.3464}, {"id": "sunnybrook-academic-family-health-team-toronto", "postal_code": "M4N 3M5", "latitude": 43.7301, "longitude": -79.3935}, {"id": "scarborough-academic-family-health-team-toronto", "postal_code": "M1T 0A2", "latitude": 43.7812, "longitude": -79.3036}, {"id": "scarborough-academic-family-health-team-ellesmere-rd-site-to", "postal_code": "M1H 2V6", "latitude": 43.7686, "longitude": -79.2389}, {"id": "scarborough-academic-family-health-team-victoria-health-cent", "postal_code": "M4C 5H1", "latitude": 43.6913, "longitude": -79.3116}, {"id": "mount-sinai-academic-family-health-team-toronto", "postal_code": "M5T 3L9", "latitude": 43.6541, "longitude": -79.3978}, {"id": "st-michael-s-hospital-academic-family-health-team-80-bond-st", "postal_code": "M5B 1X5", "latitude": 43.6572, "longitude": -79.3783}, {"id": "st-michael-s-hospital-academic-family-health-team-st-lawrenc", "postal_code": "M5A 4P5", "latitude": 43.6555, "longitude": -79.3626}, {"id": "st-michael-s-hospital-academic-family-health-team-wellesley", "postal_code": "M4Y 1J4", "latitude": 43.6656, "longitude": -79.383}] as const;
export async function POST(req: Request) {
  if (req.headers.get('x-import-token') !== TOKEN) return NextResponse.json({ ok: false }, { status: 403 });
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ ok: false }, { status: 503 });
  const result: Record<string, unknown> = {};
  for (const r of ROWS) {
    const { data, error } = await admin.from('clinics')
      .update({ postal_code: r.postal_code, latitude: r.latitude, longitude: r.longitude, updated_at: new Date().toISOString() })
      .eq('id', r.id).select('id,postal_code');
    result[r.id] = error ? error.message : data;
  }
  return NextResponse.json({ ok: true, result });
}
