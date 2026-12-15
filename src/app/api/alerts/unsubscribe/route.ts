import { NextResponse } from 'next/server';
import { unsubscribeByToken } from '@/lib/alerts';

/**
 * POST /api/alerts/unsubscribe (form field: token)
 * Confirmed unsubscribe from the confirmation page. No login (CASL).
 * Redirects back to the page showing the unsubscribed state.
 *
 * GET is kept for old emails: it no longer unsubscribes silently, it
 * sends the patient to the confirmation page to decide.
 */
export async function POST(req: Request) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const form = await req.formData().catch(() => null);
  const token = String(form?.get('token') ?? '');
  if (!token) {
    return NextResponse.redirect(`${siteUrl}/alerts/unsubscribe`, 303);
  }
  await unsubscribeByToken(token);
  return NextResponse.redirect(`${siteUrl}/alerts/unsubscribe?done=1`, 303);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get('token') ?? '';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  return NextResponse.redirect(
    `${siteUrl}/alerts/unsubscribe${token ? `?token=${encodeURIComponent(token)}` : ''}`,
  );
}
