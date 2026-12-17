import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

// One-time reverification fixes (Dec 16, 2026). Retire after use.
const TOKEN = '1e166374ceff10f03053fdc21a8e3d1b';
const FIXES = [{"nameLike": "Family First", "postal_code": "L6H 3S7", "latitude": 43.4881, "longitude": -79.7098}, {"nameLike": "HealthSense", "postal_code": "L6M 5E4", "latitude": 43.4464, "longitude": -79.7593}, {"nameLike": "Durham West", "postal_code": "L1V 1B5", "latitude": 43.8605, "longitude": -79.1618}, {"nameLike": "Academic", "postal_code": "L6A 3Z8", "latitude": 43.8501, "longitude": -79.5163}] as const;
export async function POST(req: Request) {
  if (req.headers.get('x-import-token') !== TOKEN) return NextResponse.json({ ok: false }, { status: 403 });
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ ok: false }, { status: 503 });
  const result: Record<string, unknown> = {};
  for (const f of FIXES) {
    const { data, error } = await admin.from('clinics')
      .update({ postal_code: f.postal_code, latitude: f.latitude, longitude: f.longitude, updated_at: new Date().toISOString() })
      .ilike('name', `%${f.nameLike}%`).select('id,name,postal_code');
    result[f.nameLike] = error ? error.message : data;
  }
  const { data: renamed, error: renameErr } = await admin.from('clinics')
    .update({ name: 'WELL Health Medical Centres - Halton', updated_at: new Date().toISOString() })
    .ilike('name', '%Halton Family Health Centre%').select('id,name');
  result.rename = renameErr ? renameErr.message : renamed;
  return NextResponse.json({ ok: true, result });
}
