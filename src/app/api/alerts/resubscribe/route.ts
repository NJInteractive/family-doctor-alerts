import { NextResponse } from 'next/server';
import { reactivateByToken } from '@/lib/alerts';

/**
 * POST /api/alerts/resubscribe (form field: token)
 * Undo button on the unsubscribe landing page, for accidental clicks.
 */
export async function POST(req: Request) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const form = await req.formData().catch(() => null);
  const token = String(form?.get('token') ?? '');
  if (token) await reactivateByToken(token);
  return NextResponse.redirect(`${siteUrl}/alerts/unsubscribe?undone=1`, 303);
}
