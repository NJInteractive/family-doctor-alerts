import { NextResponse } from 'next/server';
import { processAlertQueue } from '@/lib/alerts';
import { sendTrialReminders } from '@/lib/trial-reminders';

/**
 * GET/POST /api/alerts/process-queue
 * Sends pending alert emails, oldest first (max 50 per call).
 *
 * This is the cron BACKSTOP, not the primary path: the portal status route
 * sends immediately after queueing. The cron exists for rows that failed or
 * were queued while the mailer was unconfigured. Vercel Cron invokes its
 * path with a GET request, so GET must work here, not only POST. On the
 * Hobby plan a cron job can run at most once a day; vercel.json schedules
 * one daily run. Raise the frequency after upgrading to Pro.
 *
 * Protection: if CRON_SECRET (what Vercel sends as
 * `Authorization: Bearer <secret>`) or ALERT_QUEUE_SECRET is set, the
 * request must carry one of them. If neither is set, the route runs
 * unprotected and logs a warning — set a secret before launch.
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
    console.warn('[alerts] No CRON_SECRET / ALERT_QUEUE_SECRET set — process-queue is unprotected.');
  }

  const trialReminders = await sendTrialReminders();
  const result = await processAlertQueue();
  if (!result.ok) {
    const status = result.error === 'not_configured' ? 503 : 500;
    return NextResponse.json(
      { ok: false, error: result.error ?? 'db_error' },
      { status },
    );
  }
  return NextResponse.json({
    ok: true,
    sent: result.sent,
    trialRemindersSent: trialReminders.sent,
    failed: result.failed,
    pending: result.pending,
    ...(result.note ? { note: result.note } : {}),
  });
}

export async function GET(req: Request) {
  return handle(req);
}

export async function POST(req: Request) {
  return handle(req);
}
