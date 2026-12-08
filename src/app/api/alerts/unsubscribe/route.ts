import { NextResponse } from 'next/server';
import { unsubscribeByToken } from '@/lib/alerts';

/**
 * GET /api/alerts/unsubscribe?token=…
 * One-tap unsubscribe (CASL). No login. Marks the subscription inactive.
 * Redirects to the home page with a short status flag.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get('token') ?? '';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  if (!token) {
    return NextResponse.redirect(`${siteUrl}/?unsubscribed=0`);
  }
  const done = await unsubscribeByToken(token);
  return NextResponse.redirect(`${siteUrl}/?unsubscribed=${done ? '1' : '0'}`);
}
