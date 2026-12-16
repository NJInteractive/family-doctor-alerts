import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

// One-time removal (Dec 16, 2026). Remove after use.
const TOKEN = '1935392df0feb5854ffff76fc89ea0df';
export async function POST(req: Request) {
  if (req.headers.get('x-import-token') !== TOKEN) return NextResponse.json({ ok: false }, { status: 403 });
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ ok: false }, { status: 503 });
  const { error, count } = await admin.from('clinics').delete({ count: 'exact' }).ilike('name', '%Pinnacle%');
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, deleted: count });
}
