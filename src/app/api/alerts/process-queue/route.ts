import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { sendAlertEmail, isMailerConfigured } from '@/lib/mailer';

/**
 * POST /api/alerts/process-queue
 * Sends pending alert emails, oldest first (max 50 per call).
 *
 * Protection: if ALERT_QUEUE_SECRET is set, the request must carry it as
 * `Authorization: Bearer <secret>` or `?secret=<secret>` (Vercel Cron sends
 * it). If it is not set, the route runs unprotected and logs a warning —
 * set the secret before launch.
 *
 * If the mailer is not configured (no dedicated Gmail yet), nothing is
 * sent: pending rows stay pending and the response says so.
 */
export async function POST(req: Request) {
  const secret = process.env.ALERT_QUEUE_SECRET;
  if (secret) {
    const url = new URL(req.url);
    const provided =
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ??
      url.searchParams.get('secret') ??
      '';
    if (provided !== secret) {
      return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
    }
  } else {
    console.warn('[alerts] ALERT_QUEUE_SECRET is not set — process-queue is unprotected.');
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: 'not_configured', message: 'Supabase is not configured.' },
      { status: 503 },
    );
  }
  if (!isMailerConfigured()) {
    const { count } = await admin
      .from('alert_queue')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');
    return NextResponse.json({
      ok: true,
      sent: 0,
      pending: count ?? 0,
      note: 'Mailer is not configured — pending alerts were left queued, nothing was sent.',
    });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const { data: rows, error } = await admin
    .from('alert_queue')
    .select('id, subscription_id, clinic_id')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(50);

  if (error || !rows) {
    console.error('[alerts] queue read failed:', error?.message);
    return NextResponse.json({ ok: false, error: 'db_error' }, { status: 500 });
  }

  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    const { data: sub } = await admin
      .from('alert_subscriptions')
      .select('email, unsubscribe_token, is_active')
      .eq('id', row.subscription_id)
      .single();
    const { data: clinic } = await admin
      .from('clinics')
      .select('name, area')
      .eq('id', row.clinic_id)
      .single();

    if (!sub || !sub.is_active || !clinic) {
      await admin.from('alert_queue').update({ status: 'skipped' }).eq('id', row.id);
      continue;
    }

    const result = await sendAlertEmail({
      to: sub.email,
      clinicName: clinic.name,
      clinicArea: clinic.area,
      unsubscribeUrl: `${siteUrl}/api/alerts/unsubscribe?token=${sub.unsubscribe_token}`,
    });

    if (result.sent) {
      await admin
        .from('alert_queue')
        .update({ status: 'sent', sent_at: new Date().toISOString() })
        .eq('id', row.id);
      sent += 1;
    } else {
      await admin
        .from('alert_queue')
        .update({ status: 'failed', error: result.reason ?? 'send_failed' })
        .eq('id', row.id);
      failed += 1;
    }
  }

  return NextResponse.json({ ok: true, sent, failed, pending: rows.length - sent - failed });
}
