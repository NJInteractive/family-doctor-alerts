import { NextResponse } from 'next/server';
import { getSubscriptionByToken, unsubscribeByToken } from '@/lib/alerts';

/**
 * POST /api/alerts/unsubscribe (token in form field or query string)
 * The actual unsubscribe. Called by the landing page right after it
 * loads (so mail scanners that only fetch the link change nothing),
 * and by mail apps' native one-click unsubscribe button
 * (List-Unsubscribe-Post). No login (CASL).
 *
 * GET never unsubscribes; it sends the patient to the landing page.
 */
export async function POST(req: Request) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const url = new URL(req.url);
  let token = url.searchParams.get('token') ?? '';
  if (!token) {
    const form = await req.formData().catch(() => null);
    token = String(form?.get('token') ?? '');
  }
  let ok = false;
  if (token) {
    const sub = await getSubscriptionByToken(token);
    ok = sub ? !sub.isActive || (await unsubscribeByToken(token)) : false;
  }
  if (req.headers.get('accept')?.includes('application/json')) {
    return NextResponse.json({ ok }, { status: ok ? 200 : 500 });
  }
  return NextResponse.redirect(
    ok
      ? `${siteUrl}/alerts/unsubscribe?done=1`
      : `${siteUrl}/alerts/unsubscribe?token=${encodeURIComponent(token)}&error=1`,
    303,
  );
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get('token') ?? '';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  return NextResponse.redirect(
    `${siteUrl}/alerts/unsubscribe${token ? `?token=${encodeURIComponent(token)}` : ''}`,
  );
}
