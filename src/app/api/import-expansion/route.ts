import { NextResponse } from 'next/server';

// Retired one-time import route (Dec 16, 2026). Inert stub.
export async function POST() {
  return NextResponse.json({ ok: false }, { status: 404 });
}
