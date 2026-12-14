import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getClinicNumbers, monthWindow } from '@/lib/requests';
import { sendMonthlyReportEmail } from '@/lib/mailer';

/**
 * GET/POST /api/reports/monthly
 *
 * Sends each Verified clinic its numbers for the previous calendar month:
 * patient requests received through the site, patients waiting for alerts,
 * alerts sent. This email is the renewal evidence, so it goes out even when
 * a number is zero — a quiet month is information too, and it is what the
 * per-clinic trial-extension decision rests on.
 *
 * Scheduled by Vercel Cron on the 1st of each month (vercel.json). Sample
 * clinics are skipped. Protection matches the alert-queue cron: CRON_SECRET
 * (sent by Vercel as a Bearer token) or ALERT_QUEUE_SECRET when set.
 */
async function handle(req: Request) {
  const secrets = [process.env.CRON_SECRET, process.env.ALERT_QUEUE_SECRET].filter(
    (s): s is string => Boolean(s),
  );
  if (secrets.length > 0) {
    const url = new URL(req.url);
    const provided =
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ??
      url.searchParams.get('secret') ??
      '';
    if (!secrets.includes(provided)) {
      return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
    }
  } else {
    console.warn('[reports] No CRON_SECRET set — monthly report route is unprotected.');
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }

  const { data: clinics, error } = await admin
    .from('clinics')
    .select('id, name, contact_email')
    .eq('tier', 'verified')
    .eq('is_sample', false)
    .not('contact_email', 'is', null);
  if (error) {
    console.error('[reports] clinic load failed:', error.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }

  const window = monthWindow(new Date(), true);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://family-doctor-alerts.vercel.app';
  let sent = 0;
  let failed = 0;
  for (const clinic of clinics ?? []) {
    const numbers = await getClinicNumbers(admin, clinic.id, window);
    const result = await sendMonthlyReportEmail({
      to: clinic.contact_email as string,
      clinicName: clinic.name,
      monthLabel: window.label,
      requestsLastMonth: numbers.requestsThisMonth,
      requestsTotal: numbers.requestsTotal,
      alertSubscribers: numbers.alertSubscribers,
      alertsSentLastMonth: numbers.alertsSentThisMonth,
      portalUrl: `${siteUrl}/portal`,
    });
    if (result.sent) sent += 1;
    else failed += 1;
  }

  return NextResponse.json({ ok: true, month: window.label, sent, failed });
}

export async function GET(req: Request) {
  return handle(req);
}

export async function POST(req: Request) {
  return handle(req);
}
